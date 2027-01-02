import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const safeDate = (value: string | null) => value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const q = (params.get("q") || "").trim().slice(0, 160);
    const department = (params.get("department") || "").trim().slice(0, 180);
    const municipality = (params.get("municipality") || "").trim().slice(0, 180);
    const sector = (params.get("sector") || "").trim().slice(0, 160);
    const people = (params.get("people") || "").trim().slice(0, 220);
    const community = (params.get("community") || "").trim().slice(0, 220);
    const status = (params.get("status") || "").trim().slice(0, 120);
    const stage = (params.get("stage") || "").trim().slice(0, 180);
    const from = safeDate(params.get("from"));
    const to = safeDate(params.get("to"));
    const where = ["p.data_scope='CURRENT'"];
    // mysql2's execute overload accepts primitive bind values, while this list is
    // assembled incrementally from validated query parameters.
    const values: any[] = [];
    if (q) {
      where.push("(p.code LIKE ? OR p.name LIKE ? OR p.executor LIKE ? OR c.name LIKE ? OR c.people LIKE ?)");
      const like = `%${q}%`;
      values.push(like, like, like, like, like);
    }
    for (const [value, column] of [
      [department, "c.department"], [municipality, "c.municipality"], [sector, "p.sector"],
      [people, "c.people"], [community, "c.name"], [status, "pc.status"], [stage, "pc.stage"],
    ] as const) {
      if (value) {
        where.push(`${column}=?`);
        values.push(value);
      }
    }
    const eventTests: string[] = [];
    const dateValues: string[] = [];
    if (from) { eventTests.push("COALESCE(e.actual_on,e.admin_act_date,e.planned_on)>=?"); dateValues.push(from); }
    if (to) { eventTests.push("COALESCE(e.actual_on,e.admin_act_date,e.planned_on)<=?"); dateValues.push(to); }
    if (eventTests.length) {
      const relationTests = [from ? "pc.source_recorded_at>=?" : "", to ? "pc.source_recorded_at<=?" : ""].filter(Boolean).join(" AND ");
      where.push(`(EXISTS(SELECT 1 FROM fms_poa_stage_events e WHERE e.poa_id=p.id AND e.community_id=c.id AND ${eventTests.join(" AND ")}) OR (${relationTests}))`);
      values.push(...dateValues, ...dateValues);
    }
    const whereSql = `WHERE ${where.join(" AND ")}`;
    const pool = getPool();
    const [[summaryRows], [stages], [statuses], [sectors], [departments], [municipalities], [communities], [timeline], [records], [siteRows], [municipalRows], [documents]] = await Promise.all([
      pool.execute<any[]>(`SELECT COUNT(DISTINCT p.id) poas,COUNT(DISTINCT pc.id) relationships,COUNT(DISTINCT c.id) communities,COUNT(DISTINCT CASE WHEN EXISTS(SELECT 1 FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1 AND pl.precision_level IN ('PROJECT','SITE')) THEN p.id END) exactLocations,COUNT(DISTINCT CASE WHEN NOT EXISTS(SELECT 1 FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1 AND pl.precision_level IN ('PROJECT','SITE')) AND EXISTS(SELECT 1 FROM fms_poa_communities pc2 JOIN fms_communities c2 ON c2.id=pc2.community_id JOIN fms_municipality_reference_points mr ON mr.dane_municipality=c2.dane_municipality WHERE pc2.poa_id=p.id) THEN p.id END) municipalReferences,COUNT(DISTINCT CASE WHEN NOT EXISTS(SELECT 1 FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1) AND NOT EXISTS(SELECT 1 FROM fms_poa_communities pc2 JOIN fms_communities c2 ON c2.id=pc2.community_id JOIN fms_municipality_reference_points mr ON mr.dane_municipality=c2.dane_municipality WHERE pc2.poa_id=p.id) THEN p.id END) withoutLocation,COUNT(DISTINCT CASE WHEN NULLIF(TRIM(pc.stage),'') IS NOT NULL THEN pc.id END) withStage,COUNT(DISTINCT CASE WHEN NULLIF(TRIM(pc.status),'') IS NOT NULL THEN pc.id END) withStatus,COUNT(DISTINCT CASE WHEN NULLIF(TRIM(c.people),'') IS NOT NULL THEN c.id END) withPeople,COUNT(DISTINCT CASE WHEN pc.is_completed=1 THEN pc.id END) completedRelationships FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql}` , values),
      pool.execute<any[]>(`SELECT COALESCE(NULLIF(TRIM(pc.stage),''),'Sin etapa registrada') label,COUNT(DISTINCT pc.id) value,COUNT(DISTINCT p.id) poas FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY COALESCE(NULLIF(TRIM(pc.stage),''),'Sin etapa registrada') ORDER BY value DESC LIMIT 18`, values),
      pool.execute<any[]>(`SELECT COALESCE(NULLIF(TRIM(pc.status),''),'Sin estado registrado') label,COUNT(DISTINCT pc.id) value FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY COALESCE(NULLIF(TRIM(pc.status),''),'Sin estado registrado') ORDER BY value DESC LIMIT 18`, values),
      pool.execute<any[]>(`SELECT COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector registrado') label,COUNT(DISTINCT p.id) value FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY COALESCE(NULLIF(TRIM(p.sector),''),'Sin sector registrado') ORDER BY value DESC LIMIT 18`, values),
      pool.execute<any[]>(`SELECT COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') label,COUNT(DISTINCT p.id) value,COUNT(DISTINCT c.id) communities FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') ORDER BY value DESC LIMIT 30`, values),
      pool.execute<any[]>(`SELECT COALESCE(NULLIF(TRIM(c.municipality),''),'Sin municipio') label,COALESCE(NULLIF(TRIM(c.department),''),'') department,COUNT(DISTINCT p.id) value,COUNT(DISTINCT c.id) communities FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY COALESCE(NULLIF(TRIM(c.municipality),''),'Sin municipio'),COALESCE(NULLIF(TRIM(c.department),''),'') ORDER BY value DESC LIMIT 60`, values),
      pool.execute<any[]>(`SELECT c.id,c.name,c.people,c.department,c.municipality,COUNT(DISTINCT p.id) poas,COUNT(DISTINCT p.sector) sectors,GROUP_CONCAT(DISTINCT NULLIF(TRIM(p.sector),'') ORDER BY p.sector SEPARATOR ' · ') sectorNames FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} GROUP BY c.id,c.name,c.people,c.department,c.municipality ORDER BY poas DESC,c.name LIMIT 40`, values),
      pool.execute<any[]>(`SELECT YEAR(COALESCE(e.actual_on,e.admin_act_date,e.planned_on)) year,COUNT(*) events,COUNT(DISTINCT e.poa_id) poas,COUNT(DISTINCT e.community_id) communities FROM fms_poa_stage_events e JOIN fms_poas p ON p.id=e.poa_id JOIN fms_poa_communities pc ON pc.poa_id=e.poa_id AND pc.community_id=e.community_id JOIN fms_communities c ON c.id=e.community_id ${whereSql} AND COALESCE(e.actual_on,e.admin_act_date,e.planned_on) IS NOT NULL ${from ? "AND COALESCE(e.actual_on,e.admin_act_date,e.planned_on)>=?" : ""} ${to ? "AND COALESCE(e.actual_on,e.admin_act_date,e.planned_on)<=?" : ""} GROUP BY YEAR(COALESCE(e.actual_on,e.admin_act_date,e.planned_on)) ORDER BY year`, [...values, ...dateValues]),
      pool.execute<any[]>(`SELECT pc.id relationId,p.id poaId,p.code,p.name,p.executor,p.sector,p.registered_on registeredOn,c.id communityId,c.name community,c.people,c.department,c.municipality,pc.status,pc.stage,pc.docket_number docketNumber,pc.source_recorded_at sourceRecordedAt,pc.certified_population certifiedPopulation,(SELECT COUNT(*) FROM fms_poa_stage_events e WHERE e.poa_id=p.id AND e.community_id=c.id) stageEvents,(SELECT COUNT(*) FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1) projectLocations,(SELECT GROUP_CONCAT(DISTINCT CONCAT(pl.precision_level,': ',COALESCE(pl.public_label,'')) SEPARATOR ' · ') FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1) locationPrecision FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} ORDER BY c.department,c.municipality,p.code LIMIT 5000`, values),
      pool.execute<any[]>(`SELECT DISTINCT CONCAT('site-',pl.id) id,p.id poaId,p.code,p.name,pl.latitude,pl.longitude,pl.precision_level precisionLevel,pl.public_label label,pl.source,COALESCE(c.department,'') department,COALESCE(c.municipality,'') municipality,COALESCE(c.name,'') community FROM fms_project_locations pl JOIN fms_poas p ON p.id=pl.poa_id JOIN fms_poa_communities pc ON pc.poa_id=p.id JOIN fms_communities c ON c.id=pc.community_id ${whereSql} AND pl.is_public=1 ORDER BY p.code LIMIT 2000`, values),
      pool.execute<any[]>(`SELECT CONCAT('mun-',p.id,'-',c.dane_municipality) id,p.id poaId,p.code,p.name,m.latitude,m.longitude,'MUNICIPALITY' precisionLevel,CONCAT('Cabecera municipal de ',m.municipality) label,m.source_url source,c.department,c.municipality,GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') community FROM fms_poa_communities pc JOIN fms_poas p ON p.id=pc.poa_id JOIN fms_communities c ON c.id=pc.community_id JOIN fms_municipality_reference_points m ON m.dane_municipality=c.dane_municipality ${whereSql} AND NOT EXISTS(SELECT 1 FROM fms_project_locations pl WHERE pl.poa_id=p.id AND pl.is_public=1) GROUP BY p.id,c.dane_municipality,p.code,p.name,m.latitude,m.longitude,m.municipality,m.source_url,c.department,c.municipality ORDER BY p.code LIMIT 2000`, values),
      pool.execute<any[]>("SELECT id,kind,title,summary,published_on publishedOn,pueblo,topic,source_url sourceUrl,local_document_url localDocumentUrl FROM fms_publications WHERE status='PUBLISHED' ORDER BY published_on DESC,id DESC LIMIT 80"),
    ]);
    const summary = summaryRows[0] || {};
    const number = (value: unknown) => Number(value || 0);
    const points = [...siteRows, ...municipalRows].map((point: any) => ({ ...point, latitude: Number(point.latitude), longitude: Number(point.longitude) }));
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      filters: { q, department, municipality, sector, people, community, status, stage, from, to },
      summary: Object.fromEntries(Object.entries(summary).map(([key, value]) => [key, number(value)])),
      stages: stages.map((row: any) => ({ ...row, value: number(row.value), poas: number(row.poas) })),
      statuses: statuses.map((row: any) => ({ ...row, value: number(row.value) })),
      sectors: sectors.map((row: any) => ({ ...row, value: number(row.value) })),
      departments: departments.map((row: any) => ({ ...row, value: number(row.value), communities: number(row.communities) })),
      municipalities: municipalities.map((row: any) => ({ ...row, value: number(row.value), communities: number(row.communities) })),
      communities: communities.map((row: any) => ({ ...row, poas: number(row.poas), sectors: number(row.sectors) })),
      timeline: timeline.map((row: any) => ({ ...row, year: number(row.year), events: number(row.events), poas: number(row.poas), communities: number(row.communities) })),
      records: records.map((row: any) => ({ ...row, certifiedPopulation: row.certifiedPopulation == null ? null : number(row.certifiedPopulation), stageEvents: number(row.stageEvents), projectLocations: number(row.projectLocations) })),
      recordsLimited: records.length === 5000,
      points,
      documents,
      facets: { departments: departments.map((row: any) => row.label), municipalities: municipalities.map((row: any) => row.label), sectors: sectors.map((row: any) => row.label), stages: stages.map((row: any) => row.label), statuses: statuses.map((row: any) => row.label) },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return apiError(error);
  }
}
