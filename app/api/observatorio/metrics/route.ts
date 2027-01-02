import { NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getPool();
    const [[totals]]: any = await db.query(`SELECT (SELECT COUNT(*) FROM fms_poas WHERE data_scope='CURRENT') poas,(SELECT COUNT(*) FROM fms_poa_communities) relationships,(SELECT COUNT(DISTINCT community_id) FROM fms_poa_communities) communities,(SELECT COUNT(*) FROM fms_project_locations WHERE is_public=1) verifiedLocations`);
    const [sectors]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector') label,COUNT(DISTINCT p.id) value FROM fms_poas p WHERE p.data_scope='CURRENT' GROUP BY COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector') ORDER BY value DESC LIMIT 10`);
    const [stages]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(stage),''),'Sin etapa registrada') label,COUNT(*) value FROM fms_poa_communities GROUP BY COALESCE(NULLIF(TRIM(stage),''),'Sin etapa registrada') ORDER BY value DESC LIMIT 12`);
    const [statuses]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(status),''),'Sin estado') label,COUNT(*) value FROM fms_poa_communities GROUP BY COALESCE(NULLIF(TRIM(status),''),'Sin estado') ORDER BY value DESC LIMIT 10`);
    const [departments]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') label,COUNT(DISTINCT pc.poa_id) value FROM fms_poa_communities pc JOIN fms_communities c ON c.id=pc.community_id GROUP BY COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') ORDER BY value DESC LIMIT 10`);
    const [monthly]: any = await db.query(`SELECT DATE_FORMAT(COALESCE(actual_on,admin_act_date),'%Y-%m') month,COUNT(*) value,COUNT(DISTINCT poa_id) poas FROM fms_poa_stage_events WHERE COALESCE(actual_on,admin_act_date) IS NOT NULL GROUP BY month ORDER BY month DESC LIMIT 12`);
    const [recent]: any = await db.query(`SELECT id,title,kind,published_on publishedOn,source_url sourceUrl FROM fms_publications WHERE status='PUBLISHED' ORDER BY created_at DESC,id DESC LIMIT 5`);
    return NextResponse.json({ generatedAt: new Date().toISOString(), totals: { poas: Number(totals.poas), relationships: Number(totals.relationships), communities: Number(totals.communities), verifiedLocations: Number(totals.verifiedLocations) }, sectors: sectors.map((x: any) => ({ ...x, value: Number(x.value) })), stages: stages.map((x: any) => ({ ...x, value: Number(x.value) })), statuses: statuses.map((x: any) => ({ ...x, value: Number(x.value) })), departments: departments.map((x: any) => ({ ...x, value: Number(x.value) })), monthly:monthly.map((x:any)=>({...x,value:Number(x.value),poas:Number(x.poas)})), recent }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) { return apiError(error); }
}
