import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { canWrite } from "@/src/lib/auth";
import { projectInput, observationInput } from "@/src/lib/energy-studies";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [projects] = await getPool().query("SELECT id,name,sector,technology,phase,department,municipality,latitude,longitude,capacity_mw AS capacityMw,voltage_kv AS voltageKv,footprint_ha AS footprintHa,source_url AS sourceUrl,source_date AS sourceDate FROM fms_energy_studies_projects ORDER BY name");
    const [observations] = await getPool().query("SELECT id,project_id AS projectId,component,indicator,unit,baseline_value AS baselineValue,measured_value AS measuredValue,observed_on AS observedOn,method,source_url AS sourceUrl FROM fms_energy_environment_observations ORDER BY observed_on DESC,id DESC");
    return NextResponse.json({projects,observations});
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
