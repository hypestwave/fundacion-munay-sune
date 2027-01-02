import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { IDEAM_PRECIPITATION_SOURCE_KEY, IDEAM_STATION_SOURCE_KEY } from "@/src/lib/energy-ideam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LIMIT = 1000;
const DEFAULT_LIMIT = 250;

function isMissingTable(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR";
}

function cleanParam(value: string | null, max = 120) {
  const cleaned = (value || "").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, max) : "";
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = cleanParam(params.get("q"), 160);
  const departamento = cleanParam(params.get("departamento"));
  const municipio = cleanParam(params.get("municipio"));
  const categoria = cleanParam(params.get("categoria"));
  const estado = cleanParam(params.get("estado"));
  const zona = cleanParam(params.get("zona"));
  const subzona = cleanParam(params.get("subzona"));
  const cuenca = cleanParam(params.get("cuenca"));
  const rawLimit = Number(params.get("limit"));
  const limit = Number.isFinite(rawLimit) ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(rawLimit))) : DEFAULT_LIMIT;

  const filters: string[] = [];
  const values: Array<string | number> = [];
  if (q) {
    filters.push("(station_code LIKE ? OR station_name LIKE ? OR municipality LIKE ? OR department LIKE ?)");
    const term = `%${q}%`;
    values.push(term, term, term, term);
  }
  if (departamento) {
    filters.push("department = ?");
    values.push(departamento);
  }
  if (municipio) {
    filters.push("municipality = ?");
    values.push(municipio);
  }
  if (categoria) {
    filters.push("category = ?");
    values.push(categoria);
  }
  if (estado) {
    filters.push("status = ?");
    values.push(estado);
  }
  if (zona) {
    filters.push("hydrological_zone = ?");
    values.push(zona);
  }
  if (subzona) {
    filters.push("hydrological_subzone = ?");
    values.push(subzona);
  }
  if (cuenca) {
    filters.push("hydrological_area = ?");
    values.push(cuenca);
  }

  const bboxRaw = params.get("bbox");
  if (bboxRaw) {
    const bbox = bboxRaw.split(",").map(Number);
    if (bbox.length !== 4 || bbox.some((value) => !Number.isFinite(value))) {
      return NextResponse.json({ error: "La extensión geográfica (bbox) es inválida." }, { status: 400 });
    }
    const [west, south, east, north] = bbox;
    if (west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) {
      return NextResponse.json({ error: "La extensión geográfica está fuera de rango." }, { status: 400 });
    }
    filters.push("latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?");
    values.push(south, north, west, east);
  }

  const where = filters.length ? ` WHERE ${filters.join(" AND ")}` : "";
  try {
    const pool = getPool();
    const [rows]: any = await pool.execute(
      `SELECT station_code AS stationCode,station_name AS stationName,category,technology,status,department,municipality,altitude_m AS altitudeM,latitude,longitude,operating_area AS operatingArea,stream_name AS streamName,hydrological_area AS hydrologicalArea,hydrological_zone AS hydrologicalZone,hydrological_subzone AS hydrologicalSubzone,managing_entity AS managingEntity,installed_on AS installedOn,suspended_on AS suspendedOn,captured_at AS capturedAt FROM fms_energy_ideam_stations${where} ORDER BY department ASC,municipality ASC,station_name ASC,station_code ASC LIMIT ?`,
      [...values, limit + 1],
    );
    const truncated = rows.length > limit;
    const stations = rows.slice(0, limit).map((row: any) => ({
      ...row,
      altitudeM: row.altitudeM == null ? null : Number(row.altitudeM),
      latitude: row.latitude == null ? null : Number(row.latitude),
      longitude: row.longitude == null ? null : Number(row.longitude),
    }));
    const [totals]: any = await pool.execute(
      "SELECT COUNT(*) AS total, SUM(latitude IS NOT NULL AND longitude IS NOT NULL) AS located, MAX(captured_at) AS lastCapturedAt FROM fms_energy_ideam_stations",
    );
    const [stationSync]: any = await pool.execute(
      "SELECT source_url AS sourceUrl,source_sha256 AS sourceHash,imported_rows AS importedRows,status,message,finished_at AS finishedAt FROM fms_energy_source_sync_runs WHERE source_key=? ORDER BY id DESC LIMIT 1",
      [IDEAM_STATION_SOURCE_KEY],
    );
    const [precipitationSync]: any = await pool.execute(
      "SELECT source_url AS sourceUrl,source_date AS sourceDate,source_sha256 AS sourceHash,imported_rows AS importedRows,status,message,finished_at AS finishedAt FROM fms_energy_source_sync_runs WHERE source_key=? ORDER BY id DESC LIMIT 1",
      [IDEAM_PRECIPITATION_SOURCE_KEY],
    );
    return NextResponse.json(
      {
        source: "IDEAM · Catálogo Nacional de Estaciones",
        sourceUrl: "https://www.datos.gov.co/d/hp9r-jxuu",
        precipitationSourceUrl: "https://www.datos.gov.co/d/s54a-sgyg",
        license: "CC BY-SA 4.0",
        attribution: "IDEAM · Datos Abiertos Colombia",
        warnings: [
          "Cada estación es una observación puntual del IDEAM; no se interpola ni representa por sí sola la lluvia de un área o proyecto.",
          "La precipitación se publica como agregado diario en milímetros calculado a partir de registros cada 10 minutos con control de calidad básico OMM; valida antes de usos sensibles.",
          "Los días sin registro se reportan como huecos y no se rellenan.",
        ],
        totals: {
          stations: Number(totals[0]?.total || 0),
          located: Number(totals[0]?.located || 0),
          returned: stations.length,
          truncated,
          limit,
          lastCapturedAt: totals[0]?.lastCapturedAt || null,
        },
        sync: { stations: stationSync[0] || null, precipitation: precipitationSync[0] || null },
        stations,
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json(
        { error: "Las tablas IDEAM no están disponibles. Aplica la migración 0025 y sincroniza el catálogo de estaciones." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "No se pudo consultar el catálogo IDEAM de estaciones." }, { status: 503 });
  }
}
