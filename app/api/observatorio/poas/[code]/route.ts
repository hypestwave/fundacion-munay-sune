import {NextRequest,NextResponse} from "next/server";
import {getPool} from "@/src/lib/db";
import {apiError} from "@/src/lib/api";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(_req:NextRequest,{params}:{params:Promise<{code:string}>}){try{
  const code=decodeURIComponent((await params).code).slice(0,64),db=getPool();
  const [projects]:any=await db.execute("SELECT id,code,name,executor,license,sector,registered_on registeredOn,data_scope dataScope FROM poas WHERE code=? LIMIT 1",[code]);
  if(!projects.length)return NextResponse.json({error:"No se encontró el POA."},{status:404});
  const poa=projects[0];
  const [communities]:any=await db.execute("SELECT c.id,c.name,c.people,c.ethnic_group ethnicGroup,c.community_type communityType,c.department,c.municipality,pc.status,pc.stage,pc.management_status managementStatus,pc.source_recorded_at sourceRecordedAt,pc.certified_population certifiedPopulation,pc.total_communities totalCommunities,pc.pine,pc.has_agreements hasAgreements,pc.docket_number docketNumber,pc.is_completed isCompleted,pc.is_last_stage isLastStage FROM poa_communities pc JOIN communities c ON c.id=pc.community_id WHERE pc.poa_id=? ORDER BY c.department,c.name",[poa.id]);
  const [events]:any=await db.execute("SELECT stage,management_status managementStatus,planned_on plannedOn,actual_on actualOn,admin_act_date adminActDate,admin_act_number adminActNumber,is_completed isCompleted,is_last_stage isLastStage,source_label sourceLabel,source_sheet sourceSheet,source_row sourceRow FROM poa_stage_events WHERE poa_id=? ORDER BY actual_on DESC,planned_on DESC,id DESC LIMIT 100",[poa.id]);
  const [locations]:any=await db.execute("SELECT latitude,longitude,precision_level precisionLevel,source,public_label label,is_public isPublic FROM project_locations WHERE poa_id=? AND is_public=1",[poa.id]);
  const [publicLogs]:any=await db.execute("SELECT l.id,l.interaction_kind kind,l.occurred_on occurredOn,l.title,l.summary,l.source_url sourceUrl,c.name community FROM poa_interaction_logs l LEFT JOIN communities c ON c.id=l.community_id WHERE l.poa_id=? AND l.visibility='PUBLIC' ORDER BY l.occurred_on DESC,l.id DESC LIMIT 100",[poa.id]);
  const [publicGeometries]:any=await db.execute("SELECT g.id,g.label,g.geometry_type geometryType,g.geojson_payload geojson,g.source_url sourceUrl,g.precision_note precisionNote,c.name community FROM poa_geometries g LEFT JOIN communities c ON c.id=g.community_id WHERE g.poa_id=? AND g.visibility='PUBLIC' ORDER BY g.created_at DESC",[poa.id]);
  let referenceLocations:any[]=[];
  if(!locations.length){const [refs]:any=await db.execute("SELECT m.latitude,m.longitude,'MUNICIPALITY' precisionLevel,CONCAT('Cabecera municipal de ',m.municipality) label,m.source_url source,c.department,c.municipality,GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') communities FROM poa_communities pc JOIN communities c ON c.id=pc.community_id JOIN municipality_reference_points m ON m.dane_municipality=c.dane_municipality WHERE pc.poa_id=? GROUP BY c.dane_municipality,m.latitude,m.longitude,m.municipality,m.source_url,c.department,c.municipality ORDER BY c.department,c.municipality",[poa.id]);referenceLocations=refs}
  return NextResponse.json({poa,communities,events,locations:locations.length?locations:referenceLocations,publicLogs,publicGeometries:publicGeometries.map((row:any)=>({...row,geojson:JSON.parse(row.geojson)}))},{headers:{"Cache-Control":"no-store, max-age=0"}})
}catch(e){return apiError(e)}}
