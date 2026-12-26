import { createHash } from "node:crypto";
import { getPool } from "./db";
import { audit } from "./auth";
import { syncOfficialDocuments } from "./document-sync";

const batchSize = 5000;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export type SourceSyncResult = { httpStatus: number; body: Record<string, unknown> };

export async function syncExternalSource(id: number, userId: number | null): Promise<SourceSyncResult> {
  const db = getPool();
  const [sources]: any = await db.execute("SELECT id,source_key sourceKey,title,connector,dataset_id datasetId,source_url sourceUrl,api_url apiUrl,last_sync_at lastSyncAt,backfill_offset backfillOffset,backfill_complete backfillComplete FROM observatory_sources WHERE id=? AND active=1 LIMIT 1", [id]);
  const source = sources[0];
  if (!source) return { httpStatus: 404, body: { error: "Fuente no encontrada o inactiva." } };
  if (source.connector === "DOCUMENTAL") return syncOfficialDocuments({id:Number(source.id),sourceKey:String(source.sourceKey),title:String(source.title),sourceUrl:String(source.sourceUrl),apiUrl:source.apiUrl?String(source.apiUrl):null},userId);
  if (source.connector !== "SOCRATA" || !source.datasetId) return { httpStatus: 409, body: { error: "El conector o el conjunto configurado no son válidos." } };

  const [runResult]: any = await db.execute("INSERT INTO source_sync_runs(source_id,user_id,status) VALUES(?,?,'RUNNING')", [id, userId]);
  const runId = Number(runResult.insertId);
  try {
    const url = new URL(`https://datos.gov.co/resource/${source.datasetId}.json`);
    url.searchParams.set("$limit", String(batchSize));
    url.searchParams.set("$select", "*,:id,:updated_at");
    const isBackfill = !Boolean(source.backfillComplete);
    if (isBackfill) {
      url.searchParams.set("$order", ":id ASC");
      url.searchParams.set("$offset", String(Number(source.backfillOffset || 0)));
    } else {
      url.searchParams.set("$order", ":updated_at DESC");
    }
    if (!isBackfill && source.lastSyncAt) {
      const prior = new Date(source.lastSyncAt);
      if (!Number.isNaN(prior.valueOf())) {
        prior.setMinutes(prior.getMinutes() - 2);
        url.searchParams.set("$where", `:updated_at >= '${prior.toISOString()}'`);
      }
    }
    const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "MunaySuneObservatorio/1.0 (+https://fundacion-munay-sune.vercel.app)" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!response.ok) throw new Error(`Datos Abiertos respondió ${response.status}. Verifica disponibilidad, permisos y cuota del conjunto.`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("La fuente no devolvió una colección JSON.");
    let inserted = 0;
    let updated = 0;
    if (rows.length) {
      const incoming = rows.map((record: Record<string, unknown>) => {
        const payload = JSON.stringify(record);
        const externalKey = String(record[":id"] || digest(payload)).slice(0, 190);
        return { externalKey, payload, hash: digest(payload), sourceUpdatedAt: String(record[":updated_at"] || "").slice(0, 80) || null };
      });
      const keys = incoming.map((row: any) => row.externalKey);
      const [existing]: any = await db.query(`SELECT external_key externalKey,payload_hash payloadHash FROM source_records WHERE source_id=? AND external_key IN (${keys.map(() => "?").join(",")})`, [id, ...keys]);
      const previous = new Map(existing.map((row: any) => [row.externalKey, row.payloadHash]));
      for (const row of incoming) {
        if (!previous.has(row.externalKey)) inserted++;
        else if (previous.get(row.externalKey) !== row.hash) updated++;
      }
      const tupleSql = incoming.map(() => "(?,?,?,?,?,?)").join(",");
      const values = incoming.flatMap((row: any) => [id, row.externalKey, row.payload, row.hash, row.sourceUpdatedAt, runId]);
      await db.execute(`INSERT INTO source_records(source_id,external_key,payload,payload_hash,source_updated_at,sync_run_id) VALUES ${tupleSql} ON DUPLICATE KEY UPDATE payload=IF(payload_hash<>VALUES(payload_hash),VALUES(payload),payload),source_updated_at=VALUES(source_updated_at),payload_hash=VALUES(payload_hash),sync_run_id=VALUES(sync_run_id),fetched_at=CURRENT_TIMESTAMP`, values);
    }
    const backfillOffset = Number(source.backfillOffset || 0) + (isBackfill ? rows.length : 0);
    const backfillComplete = isBackfill ? rows.length < batchSize : true;
    const status = !backfillComplete ? "PARTIAL" : "SUCCEEDED";
    const details = isBackfill
      ? (backfillComplete ? `Captura histórica terminada en el lote desde la fila ${Number(source.backfillOffset || 0) + 1}. Las próximas ejecuciones revisan cambios nuevos.` : `Captura histórica por lotes: ${rows.length} registros; cursor ${backfillOffset}. El siguiente ciclo continúa desde este punto.`)
      : "Captura incremental de registros modificados desde el último corte, con una ventana de solape de dos minutos.";
    await db.execute("UPDATE source_sync_runs SET status=?,records_received=?,records_inserted=?,records_updated=?,finished_at=NOW(),details=? WHERE id=?", [status, rows.length, inserted, updated, details, runId]);
    await db.execute("UPDATE observatory_sources SET last_sync_at=NOW(),last_sync_status=?,last_sync_count=?,backfill_offset=?,backfill_complete=?,last_error=NULL WHERE id=?", [status, rows.length, backfillOffset, backfillComplete, id]);
    if (userId) await audit(userId, "SOURCE_SYNC_SUCCEEDED", "observatory_source", String(id), { runId, records: rows.length, inserted, updated, status });
    return { httpStatus: 200, body: { ok: true, runId, status, received: rows.length, inserted, updated, details } };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 1800) : "Falló la captura de la fuente.";
    await db.execute("UPDATE source_sync_runs SET status='FAILED',finished_at=NOW(),error_message=? WHERE id=?", [message, runId]);
    await db.execute("UPDATE observatory_sources SET last_sync_at=NOW(),last_sync_status='FAILED',last_error=? WHERE id=?", [message, id]);
    if (userId) await audit(userId, "SOURCE_SYNC_FAILED", "observatory_source", String(id), { runId, error: message });
    return { httpStatus: 502, body: { error: message, runId } };
  }
}
