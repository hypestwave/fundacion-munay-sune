import { NextRequest, NextResponse } from "next/server";
import { fetchXmSeries } from "@/src/lib/energy-xm";
import { syncUpmeGenerationProjects } from "@/src/lib/energy-upme";
import { syncAnmMiningMetadata } from "@/src/lib/energy-anm";
import { syncIdeamPrecipitation, syncIdeamStations } from "@/src/lib/energy-ideam";
import { getPool } from "@/src/lib/db";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req:NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return NextResponse.json({error:"No autorizado."},{status:401});
  try {
    const pool = getPool();
    const [migrationRows]: any = await pool.execute("SELECT COUNT(*) total FROM fms_schema_migrations WHERE version='0023_upme_generation_registry'");
    const upmeTask = Number(migrationRows[0]?.total || 0) > 0
      ? syncUpmeGenerationProjects()
      : Promise.resolve({status:"MIGRATION_REQUIRED",error:"La migración 0023 debe aplicarse antes de activar UPME."});
    const [anmMigrationRows]: any = await pool.execute("SELECT COUNT(*) total FROM fms_schema_migrations WHERE version='0024_anm_mining_metadata'");
    const anmTask = Number(anmMigrationRows[0]?.total || 0) > 0
      ? syncAnmMiningMetadata()
      : Promise.resolve({status:"MIGRATION_REQUIRED",error:"La migración 0024 debe aplicarse antes de activar el espejo ANM."});
    const [ideamMigrationRows]: any = await pool.execute("SELECT COUNT(*) total FROM fms_schema_migrations WHERE version='0025_ideam_station_monitoring'");
    const ideamReady = Number(ideamMigrationRows[0]?.total || 0) > 0;
    const ideamStationsTask = ideamReady
      ? syncIdeamStations()
      : Promise.resolve({status:"MIGRATION_REQUIRED",error:"La migración 0025 debe aplicarse antes de activar IDEAM."});
    const ideamPrecipitationTask = ideamReady
      ? syncIdeamPrecipitation()
      : Promise.resolve({status:"MIGRATION_REQUIRED",error:"La migración 0025 debe aplicarse antes de activar IDEAM."});
    const [series, upmeResult, anmResult, ideamStationsResult, ideamPrecipitationResult] = await Promise.allSettled([
      fetchXmSeries(), upmeTask, anmTask, ideamStationsTask, ideamPrecipitationTask,
    ]);
    if (series.status === "rejected") throw series.reason;
    const xmSeries = series.value;
    for (const item of xmSeries) {
      if (!item.values.length) continue;
      await pool.execute("INSERT INTO fms_energy_xm_snapshots(metric_id,observation_date,payload) VALUES(?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),collected_at=CURRENT_TIMESTAMP",
        [item.metricId,item.date,JSON.stringify(item)]);
    }
    const upme = upmeResult.status==="fulfilled"?upmeResult.value:{status:"FAILED",error:"No se pudo consultar el registro UPME."};
    const anm = anmResult.status==="fulfilled"?anmResult.value:{status:"FAILED",error:"No se pudo sincronizar el catálogo ANM."};
    const ideamStations = ideamStationsResult.status==="fulfilled"?ideamStationsResult.value:{status:"FAILED",error:"No se pudo sincronizar el catálogo IDEAM de estaciones."};
    const ideamPrecipitation = ideamPrecipitationResult.status==="fulfilled"?ideamPrecipitationResult.value:{status:"FAILED",error:"No se pudo sincronizar la precipitación IDEAM."};
    return NextResponse.json({ok:true,metrics:xmSeries.filter(s=>s.values.length).length,upme,anm,ideam:{stations:ideamStations,precipitation:ideamPrecipitation}});
  } catch {
    return NextResponse.json({error:"No se pudo guardar el corte de XM."},{status:503});
  }
}
