import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { currentUser } from "@/src/lib/auth";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
const catalogUrl = "https://api.us.socrata.com/api/catalog/v1";
const canManage = (role?: string) => role === "ADMIN" || role === "EDITOR";

export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !canManage(user.role)) return NextResponse.json({ error: "Se requiere rol editor." }, { status: 403 });
    const q = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 120);
    const [sources]: any = await getPool().execute(`SELECT s.id,s.source_key sourceKey,s.title,s.publisher,s.category,s.connector,s.dataset_id datasetId,s.source_url sourceUrl,s.api_url apiUrl,s.update_frequency updateFrequency,s.license_label licenseLabel,s.last_sync_at lastSyncAt,s.last_sync_status lastSyncStatus,s.last_sync_count lastSyncCount,s.backfill_offset backfillOffset,s.backfill_complete backfillComplete,s.last_error lastError,(SELECT COUNT(*) FROM fms_source_records r WHERE r.source_id=s.id) localCount,(SELECT COUNT(*) FROM fms_source_documents d WHERE d.source_id=s.id) documentCount FROM fms_observatory_sources s WHERE s.active=1 ORDER BY s.category,s.title`);
    if (!q) return NextResponse.json({ sources, catalog: [] });
    const url = new URL(catalogUrl);
    url.searchParams.set("q", q);
    url.searchParams.set("domains", "datos.gov.co");
    url.searchParams.set("limit", "12");
    const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "MunaySuneObservatorio/1.0 (+https://fundacion-munay-sune.vercel.app)" }, signal: AbortSignal.timeout(12000), next: { revalidate: 3600 } });
    if (!response.ok) throw new Error(`El catálogo de Datos Abiertos respondió ${response.status}.`);
    const data: any = await response.json();
    const catalog = (data.results || []).map((item: any) => ({
      datasetId: String(item.resource?.id || ""), title: String(item.resource?.name || "Sin título"), description: String(item.resource?.description || ""),
      publisher: String(item.resource?.attribution || item.owner?.display_name || "Datos Abiertos Colombia"), category: String(item.classification?.domain_category || "Datos abiertos"),
      sourceUrl: String(item.permalink || `https://www.datos.gov.co/d/${item.resource?.id}`), updatedAt: item.resource?.data_updated_at || item.resource?.updatedAt || null,
      license: String(item.metadata?.license || "Por revisar en ficha oficial"), columns: (item.resource?.columns_name || []).slice(0, 12),
    })).filter((item: any) => /^[a-z0-9]{4}-[a-z0-9]{4}$/.test(item.datasetId));
    return NextResponse.json({ sources, catalog });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !canManage(user.role)) return NextResponse.json({ error: "Se requiere rol editor." }, { status: 403 });
    const body = await request.json();
    const datasetId = String(body.datasetId || "").trim().toLowerCase();
    if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(datasetId)) return NextResponse.json({ error: "Identificador de conjunto inválido." }, { status: 400 });
    const metadataResponse = await fetch(`https://www.datos.gov.co/api/views/${datasetId}.json`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
    if (!metadataResponse.ok) return NextResponse.json({ error: "No se pudo validar el conjunto en Datos Abiertos Colombia." }, { status: 422 });
    const metadata: any = await metadataResponse.json();
    const title = String(metadata.name || body.title || datasetId).slice(0, 500);
    const publisher = String(metadata.attribution || "Datos Abiertos Colombia").slice(0, 240);
    const category = String(metadata.category || body.category || "Datos abiertos").slice(0, 120);
    const sourceUrl = `https://www.datos.gov.co/d/${datasetId}`;
    const apiUrl = `https://datos.gov.co/resource/${datasetId}.json`;
    const sourceKey = `socrata-${datasetId}`;
    await getPool().execute(`INSERT INTO fms_observatory_sources(source_key,title,publisher,category,connector,dataset_id,source_url,api_url,update_frequency,license_label,created_by,last_sync_status) VALUES(?,?,?,?, 'SOCRATA', ?, ?, ?, 'Según metadatos del publicador · revisar mensualmente', ?, ?, 'PENDING') ON DUPLICATE KEY UPDATE title=VALUES(title),publisher=VALUES(publisher),category=VALUES(category),source_url=VALUES(source_url),api_url=VALUES(api_url),license_label=VALUES(license_label),active=1`, [sourceKey, title, publisher, category, datasetId, sourceUrl, apiUrl, String(metadata.license?.name || "Consultar ficha del conjunto").slice(0, 180), user.id]);
    const [rows]: any = await getPool().execute("SELECT id FROM fms_observatory_sources WHERE dataset_id=? LIMIT 1", [datasetId]);
    return NextResponse.json({ ok: true, id: rows[0]?.id, title });
  } catch (error) { return apiError(error); }
}
