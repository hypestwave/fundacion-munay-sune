import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SERVICE = "https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer";
const LAYERS: Record<string, number> = { solicitudes: 2, titulos: 4 };
const FIELDS: Record<string, string> = {
  solicitudes: "CODIGO_EXPEDIENTE,AREA_HA,ESTADO,MODALIDAD,MINERALES,DEPARTAMENTOS,MUNICIPIOS,FECHA_DE_SOLICITUD,FECHA_TERMINACION",
  titulos: "CODIGO_EXPEDIENTE,AREA_HA,ESTADO,MODALIDAD,ETAPA,MINERALES,DEPARTAMENTOS,MUNICIPIOS,FECHA_DE_INSCRIPCION,FECHA_TERMINACION",
};

function numberParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const layerKey = params.get("layer") || "titulos";
  const layerId = LAYERS[layerKey];
  const bbox = (params.get("bbox") || "").split(",").map(Number);
  const zoom = numberParam(params.get("zoom"), 0);
  if (layerId == null || bbox.length !== 4 || bbox.some((value) => !Number.isFinite(value))) {
    return NextResponse.json({ error: "Capa o extensión geográfica inválida." }, { status: 400 });
  }
  const [west, south, east, north] = bbox;
  if (west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) {
    return NextResponse.json({ error: "La extensión geográfica está fuera de rango." }, { status: 400 });
  }
  if (zoom < 6.5) {
    return NextResponse.json({ type: "FeatureCollection", features: [], zoomInRequired: true });
  }

  const query = new URL(SERVICE + "/" + layerId + "/query");
  query.searchParams.set("where", "1=1");
  query.searchParams.set("outFields", FIELDS[layerKey]);
  query.searchParams.set("returnGeometry", "true");
  query.searchParams.set("geometry", [west, south, east, north].join(","));
  query.searchParams.set("geometryType", "esriGeometryEnvelope");
  query.searchParams.set("spatialRel", "esriSpatialRelIntersects");
  query.searchParams.set("inSR", "4326");
  query.searchParams.set("outSR", "4326");
  query.searchParams.set("maxAllowableOffset", String(Math.max(0.00015, Math.min(0.02, 0.01 * 2 ** (7 - zoom)))));
  query.searchParams.set("geometryPrecision", "5");
  query.searchParams.set("resultRecordCount", "300");
  query.searchParams.set("f", "geojson");

  try {
    const response = await fetch(query, {
      headers: { Accept: "application/geo+json,application/json" },
      signal: AbortSignal.timeout(20000),
      next: { revalidate: 300 },
    });
    if (!response.ok) throw new Error("ANM_HTTP_" + response.status);
    const data = await response.json();
    if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      throw new Error("ANM_GEOJSON_INVALID");
    }
    return NextResponse.json({
      ...data,
      layer: layerKey,
      source: SERVICE + "/" + layerId,
      sourceSpatialReference: 4686,
      outputSpatialReference: 4326,
      truncated: Boolean(data.exceededTransferLimit),
      limit: 300,
      notice: "La capa representa el registro catastral publicado por la ANM en el momento de consulta; no prueba actividad en campo ni acredita impactos.",
    }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } });
  } catch {
    return NextResponse.json({ error: "La capa geográfica de ANM no está disponible en este momento." }, { status: 503 });
  }
}
