import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const layer = request.nextUrl.searchParams.get("layer");
  const search = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 160);
  const limit = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 25));
  if (layer && !["2", "4"].includes(layer)) return NextResponse.json({ error: "La capa debe ser 2 (solicitudes) o 4 (títulos)." }, { status: 400 });
  try {
    const pool = getPool();
    const filters: string[] = [];
    const values: Array<string | number> = [];
    if (layer) { filters.push("layer_id=?"); values.push(Number(layer)); }
    if (search) {
      filters.push("(external_id LIKE ? OR status LIKE ? OR modality LIKE ? OR stage LIKE ? OR minerals LIKE ? OR departments LIKE ? OR municipalities LIKE ?)");
      const term = `%${search}%`;
      values.push(term,term,term,term,term,term,term);
    }
    const where = filters.length ? ` WHERE ${filters.join(" AND ")}` : "";
    const [rows]: any = await pool.execute(
      `SELECT layer_id AS layerId,external_id AS externalId,area_ha AS areaHa,status,modality,stage,minerals,departments,municipalities,registered_on AS registeredOn,termination_on AS terminationOn,record_sha256 AS recordHash,captured_at AS capturedAt FROM fms_energy_anm_mining_records${where} ORDER BY captured_at DESC,external_id LIMIT ?`,
      [...values, limit]);
    const [counts]: any = await pool.execute("SELECT layer_id,COUNT(*) total,MAX(captured_at) lastCapturedAt FROM fms_energy_anm_mining_records GROUP BY layer_id");
    const [sync]: any = await pool.execute("SELECT source_url AS sourceUrl,source_sha256 AS sourceHash,imported_rows AS importedRows,status,finished_at AS finishedAt FROM fms_energy_source_sync_runs WHERE source_key='ANM_MINING_CADASTRE' ORDER BY finished_at DESC LIMIT 1");
    return NextResponse.json({ source: "Agencia Nacional de Minería · Catastro minero", sourceUrl: "https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer", liveGeometry: "/api/estudios/energia/mineria", counts, sync: sync[0] || null, rows });
  } catch {
    return NextResponse.json({ error: "El catálogo ANM aún no está sincronizado o no está disponible." }, { status: 503 });
  }
}
