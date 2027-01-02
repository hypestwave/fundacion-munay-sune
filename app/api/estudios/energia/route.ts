import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { canWrite } from "@/src/lib/auth";
import { projectInput, observationInput } from "@/src/lib/energy-studies";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [columnRows]: any = await getPool().execute("SELECT COUNT(*) total FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='fms_energy_studies_projects' AND column_name='source_key'");
    const [tableRows]: any = await getPool().execute("SELECT COUNT(*) total FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='fms_energy_source_sync_runs'");
    const sourceSchemaReady = Number(columnRows[0]?.total || 0) > 0 && Number(tableRows[0]?.total || 0) > 0;
    const projectFields = sourceSchemaReady
      ? "source_key AS sourceKey,external_id AS externalId,generation_type AS generationType,resource,registered_on AS registeredOn,construction_start_date AS constructionStartDate,operation_date AS operationDate,valid_until AS validUntil,regulatory_framework AS regulatoryFramework,validity_reason AS validityReason,source_sha256 AS sourceSha256"
      : "NULL AS sourceKey,NULL AS externalId,NULL AS generationType,NULL AS resource,NULL AS registeredOn,NULL AS constructionStartDate,NULL AS operationDate,NULL AS validUntil,NULL AS regulatoryFramework,NULL AS validityReason,NULL AS sourceSha256";
    const [projects] = await getPool().query(`SELECT p.id,p.name,p.sector,p.technology,p.phase,p.department,p.municipality,COALESCE(p.latitude,m.latitude) latitude,COALESCE(p.longitude,m.longitude) longitude,CASE WHEN p.latitude IS NOT NULL THEN 'PROJECT' WHEN m.dane_municipality IS NOT NULL THEN 'MUNICIPALITY' ELSE NULL END locationPrecision,p.capacity_mw AS capacityMw,p.voltage_kv AS voltageKv,p.footprint_ha AS footprintHa,p.source_url AS sourceUrl,p.source_date AS sourceDate,${projectFields} FROM fms_energy_studies_projects p LEFT JOIN fms_municipality_reference_points m ON CONVERT(m.municipality USING utf8mb4) COLLATE utf8mb4_unicode_ci=CONVERT(p.municipality USING utf8mb4) COLLATE utf8mb4_unicode_ci AND CONVERT(m.department USING utf8mb4) COLLATE utf8mb4_unicode_ci=CONVERT(p.department USING utf8mb4) COLLATE utf8mb4_unicode_ci ORDER BY p.name`);
    const [observations] = await getPool().query("SELECT id,project_id AS projectId,component,indicator,unit,baseline_value AS baselineValue,measured_value AS measuredValue,observed_on AS observedOn,method,source_url AS sourceUrl FROM fms_energy_environment_observations ORDER BY observed_on DESC,id DESC");
    const [sourceSync] = sourceSchemaReady ? await getPool().query("SELECT source_key AS sourceKey,source_url AS sourceUrl,source_date AS sourceDate,source_sha256 AS sha256,file_size_bytes AS fileSizeBytes,imported_rows AS importedRows,status,finished_at AS finishedAt,message FROM fms_energy_source_sync_runs WHERE source_key='UPME_GENERACION' ORDER BY started_at DESC,id DESC LIMIT 1") : [[]];
    return NextResponse.json({projects,observations,sourceSync:(sourceSync as any[])[0]||null});
  } catch {
    return NextResponse.json({error:"El registro técnico no está disponible. Verifica la migración de estudios."},{status:503});
  }
}
export async function POST(req:NextRequest) {
  try {
    const user = await canWrite();
    if (!user) return NextResponse.json({error:"Se requiere una sesión editorial."},{status:403});
    const input = await req.json();
    if (input.kind === "project") {
      const parsed = projectInput.safeParse(input.data);
      if (!parsed.success) return NextResponse.json({error:parsed.error.issues[0].message},{status:400});
      const p = parsed.data;
      const [result] = await getPool().execute<import("mysql2").ResultSetHeader>(
        "INSERT INTO fms_energy_studies_projects(name,sector,technology,phase,department,municipality,latitude,longitude,capacity_mw,voltage_kv,footprint_ha,source_url,source_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [p.name,p.sector,p.technology,p.phase,p.department,p.municipality,p.latitude??null,p.longitude??null,p.capacityMw??null,p.voltageKv??null,p.footprintHa??null,p.sourceUrl,p.sourceDate]);
      return NextResponse.json({id:result.insertId},{status:201});
    }
    if (input.kind === "observation") {
      const parsed = observationInput.safeParse(input.data);
      if (!parsed.success) return NextResponse.json({error:parsed.error.issues[0].message},{status:400});
      const p = parsed.data;
      const [result] = await getPool().execute<import("mysql2").ResultSetHeader>(
        "INSERT INTO fms_energy_environment_observations(project_id,component,indicator,unit,baseline_value,measured_value,observed_on,method,source_url) VALUES(?,?,?,?,?,?,?,?,?)",
        [p.projectId,p.component,p.indicator,p.unit,p.baselineValue??null,p.measuredValue,p.observedOn,p.method,p.sourceUrl]);
      return NextResponse.json({id:result.insertId},{status:201});
    }
    return NextResponse.json({error:"Tipo de registro desconocido."},{status:400});
  } catch {
    return NextResponse.json({error:"No se pudo guardar el registro técnico."},{status:503});
  }
}
