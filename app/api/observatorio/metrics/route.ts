import { NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getPool();
    const [[totals]]: any = await db.query(`SELECT (SELECT COUNT(*) FROM poas WHERE data_scope='CURRENT') poas,(SELECT COUNT(*) FROM poa_communities) relationships,(SELECT COUNT(DISTINCT community_id) FROM poa_communities) communities,(SELECT COUNT(*) FROM project_locations WHERE is_public=1) verifiedLocations`);
    const [sectors]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector') label,COUNT(DISTINCT p.id) value FROM poas p WHERE p.data_scope='CURRENT' GROUP BY COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector') ORDER BY value DESC LIMIT 10`);
    const [stages]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(stage),''),'Sin etapa registrada') label,COUNT(*) value FROM poa_communities GROUP BY COALESCE(NULLIF(TRIM(stage),''),'Sin etapa registrada') ORDER BY value DESC LIMIT 12`);
    const [statuses]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(status),''),'Sin estado') label,COUNT(*) value FROM poa_communities GROUP BY COALESCE(NULLIF(TRIM(status),''),'Sin estado') ORDER BY value DESC LIMIT 10`);
    const [departments]: any = await db.query(`SELECT COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') label,COUNT(DISTINCT pc.poa_id) value FROM poa_communities pc JOIN communities c ON c.id=pc.community_id GROUP BY COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') ORDER BY value DESC LIMIT 10`);
    return NextResponse.json({ generatedAt: new Date().toISOString(), totals: { poas: Number(totals.poas), relationships: Number(totals.relationships), communities: Number(totals.communities), verifiedLocations: Number(totals.verifiedLocations) }, sectors: sectors.map((x: any) => ({ ...x, value: Number(x.value) })), stages: stages.map((x: any) => ({ ...x, value: Number(x.value) })), statuses: statuses.map((x: any) => ({ ...x, value: Number(x.value) })), departments: departments.map((x: any) => ({ ...x, value: Number(x.value) })) }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) { return apiError(error); }
}
