import { createHash } from "node:crypto";

const SERVICE = "https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer";
const SOURCE_KEY = "ANM_MINING_CADASTRE";
const SAFE_FIELDS: Record<number, string> = {
  2: "OBJECTID,CODIGO_EXPEDIENTE,AREA_HA,ESTADO,MODALIDAD,MINERALES,DEPARTAMENTOS,MUNICIPIOS,FECHA_DE_SOLICITUD,FECHA_TERMINACION",
  4: "OBJECTID,CODIGO_EXPEDIENTE,AREA_HA,ESTADO,MODALIDAD,ETAPA,MINERALES,DEPARTAMENTOS,MUNICIPIOS,FECHA_DE_INSCRIPCION,FECHA_TERMINACION",
};
const LAYERS = [2, 4] as const;
const PAGE_SIZE = 1000;

function text(value: unknown): string | null {
  if (value == null) return null;
  const result = String(value).replace(/\s+/g, " ").trim();
  return result ? result.slice(0, 4000) : null;
}
function dateValue(value: unknown): string | null {
  const timestamp = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  const date = new Date(timestamp);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString().slice(0, 10);
}
function safeRecord(layerId: number, attributes: Record<string, unknown>) {
  const externalId = text(attributes.CODIGO_EXPEDIENTE) || text(attributes.OBJECTID);
  if (!externalId) return null;
  const area = Number(attributes.AREA_HA);
  const record = {
    layerId,
    externalId,
    areaHa: Number.isFinite(area) ? area : null,
    status: text(attributes.ESTADO),
    modality: text(attributes.MODALIDAD),
    stage: text(attributes.ETAPA),
    minerals: text(attributes.MINERALES),
    departments: text(attributes.DEPARTAMENTOS),
    municipalities: text(attributes.MUNICIPIOS),
    registeredOn: dateValue(attributes.FECHA_DE_INSCRIPCION ?? attributes.FECHA_DE_SOLICITUD),
    terminationOn: dateValue(attributes.FECHA_TERMINACION),
  };
  const recordHash = createHash("sha256").update(JSON.stringify(record)).digest("hex");
  return { ...record, recordHash };
}
async function queryPage(layerId: number, offset: number) {
  const url = new URL(`${SERVICE}/${layerId}/query`);
  url.searchParams.set("where", "1=1");
  url.searchParams.set("outFields", SAFE_FIELDS[layerId]);
  url.searchParams.set("returnGeometry", "false");
  url.searchParams.set("orderByFields", "OBJECTID ASC");
  url.searchParams.set("resultOffset", String(offset));
  url.searchParams.set("resultRecordCount", String(PAGE_SIZE));
  url.searchParams.set("f", "json");
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!response.ok) throw new Error(`ANM_HTTP_${response.status}`);
  const data = await response.json();
  if (data?.error || !Array.isArray(data?.features)) throw new Error("ANM_ATTRIBUTES_INVALID");
  return { features: data.features as Array<{ attributes: Record<string, unknown> }>, exceeded: Boolean(data.exceededTransferLimit) };
}
async function queryCount(layerId: number) {
  const url = new URL(`${SERVICE}/${layerId}/query`);
  url.searchParams.set("where", "1=1");
  url.searchParams.set("returnCountOnly", "true");
  url.searchParams.set("f", "json");
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!response.ok) throw new Error(`ANM_HTTP_${response.status}`);
  const data = await response.json();
  if (data?.error || !Number.isFinite(data?.count)) throw new Error("ANM_COUNT_INVALID");
  return Number(data.count);
}

export async function syncAnmMiningMetadata(force = false, poolOverride?: any) {
  const pool = poolOverride || (await import("@/src/lib/db")).getPool();
  const [recent]: any = await pool.execute(
    "SELECT finished_at FROM fms_energy_source_sync_runs WHERE source_key=? AND status='SUCCEEDED' ORDER BY finished_at DESC LIMIT 1", [SOURCE_KEY]);
  if (!force && recent[0]?.finished_at && Date.now() - new Date(recent[0].finished_at).valueOf() < 72 * 60 * 60 * 1000) {
    return { status: "FRESH", lastSync: recent[0].finished_at };
  }

  const startedAt = new Date();
  const records: ReturnType<typeof safeRecord>[] = [];
  const expectedByLayer = new Map<number, number>();
  for (const layerId of LAYERS) {
    expectedByLayer.set(layerId, await queryCount(layerId));
    let offset = 0;
    while (true) {
      const page = await queryPage(layerId, offset);
      for (const feature of page.features) {
        const record = safeRecord(layerId, feature.attributes || {});
        if (record) records.push(record);
      }
      offset += page.features.length;
      if (!page.exceeded && page.features.length < PAGE_SIZE) break;
      if (!page.features.length || offset > 50000) throw new Error("ANM_PAGINATION_INCOMPLETE");
    }
  }
  if (!records.length || LAYERS.some((layerId) => records.filter((record) => record?.layerId === layerId).length !== expectedByLayer.get(layerId)))
    throw new Error("ANM_CATALOG_INCOMPLETE");
  const sorted = records.sort((a, b) => (a!.layerId - b!.layerId) || a!.externalId.localeCompare(b!.externalId, "en"));
  const sourceHash = createHash("sha256").update(sorted.map((record) => `${record!.layerId}:${record!.externalId}:${record!.recordHash}`).join("\n")).digest("hex");
  const sourceUrl = `${SERVICE}/query`;
  const [existing]: any = await pool.execute("SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? AND status='SUCCEEDED' LIMIT 1", [SOURCE_KEY, sourceHash]);
  if (existing.length) return { status: "UNCHANGED", rows: records.length, sourceHash };

  const [insert]: any = await pool.execute(
    "INSERT INTO fms_energy_source_sync_runs(source_key,source_url,source_sha256,file_size_bytes,imported_rows,status) VALUES(?,?,?,?,?,'RUNNING') ON DUPLICATE KEY UPDATE status='RUNNING',message=NULL,started_at=CURRENT_TIMESTAMP,finished_at=NULL,imported_rows=VALUES(imported_rows)",
    [SOURCE_KEY, sourceUrl, sourceHash, 0, records.length]);
  const [runRows]: any = await pool.execute("SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? LIMIT 1", [SOURCE_KEY, sourceHash]);
  const runId = runRows[0]?.id || insert.insertId;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("DELETE FROM fms_energy_anm_mining_records WHERE layer_id IN (2,4)");
    for (let offset = 0; offset < sorted.length; offset += 150) {
      const batch = sorted.slice(offset, offset + 150).map((item) => {
        const record = item!;
        const safePayload = JSON.stringify({
          externalId: record.externalId, areaHa: record.areaHa, status: record.status, modality: record.modality,
          stage: record.stage, minerals: record.minerals, departments: record.departments, municipalities: record.municipalities,
          registeredOn: record.registeredOn, terminationOn: record.terminationOn,
        });
        return { record, safePayload };
      });
      const currentRows = batch.map(({ record }) => [record.layerId,record.externalId,record.areaHa,record.status,record.modality,record.stage,record.minerals,record.departments,record.municipalities,record.registeredOn,record.terminationOn,`${SERVICE}/${record.layerId}`,record.recordHash,startedAt]);
      await connection.query(
        "INSERT INTO fms_energy_anm_mining_records(layer_id,external_id,area_ha,status,modality,stage,minerals,departments,municipalities,registered_on,termination_on,source_url,record_sha256,captured_at) VALUES ? ON DUPLICATE KEY UPDATE area_ha=VALUES(area_ha),status=VALUES(status),modality=VALUES(modality),stage=VALUES(stage),minerals=VALUES(minerals),departments=VALUES(departments),municipalities=VALUES(municipalities),registered_on=VALUES(registered_on),termination_on=VALUES(termination_on),source_url=VALUES(source_url),record_sha256=VALUES(record_sha256),captured_at=VALUES(captured_at)",
        [currentRows]);
      const snapshotRows = batch.map(({ record, safePayload }) => [record.layerId,record.externalId,record.recordHash,safePayload,`${SERVICE}/${record.layerId}`,startedAt]);
      await connection.query(
        "INSERT IGNORE INTO fms_energy_anm_mining_snapshots(layer_id,external_id,record_sha256,safe_payload,source_url,captured_at) VALUES ?",
        [snapshotRows]);
    }
    await connection.execute("UPDATE fms_energy_source_sync_runs SET status='SUCCEEDED',imported_rows=?,message=NULL,finished_at=CURRENT_TIMESTAMP WHERE id=?", [records.length, runId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    await pool.execute("UPDATE fms_energy_source_sync_runs SET status='FAILED',message=?,finished_at=CURRENT_TIMESTAMP WHERE id=?", [String(error).slice(0, 480), runId]);
    throw error;
  } finally { connection.release(); }
  return { status: "UPDATED", rows: records.length, sourceHash, layers: { requests: records.filter((record) => record?.layerId === 2).length, titles: records.filter((record) => record?.layerId === 4).length } };
}
