import { NextRequest, NextResponse } from "next/server";
import { fetchXmSeries } from "@/src/lib/energy-xm";
import { getPool } from "@/src/lib/db";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req:NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return NextResponse.json({error:"No autorizado."},{status:401});
  try {
    const series = await fetchXmSeries();
    for (const item of series) {
      if (!item.values.length) continue;
      await getPool().execute("INSERT INTO fms_energy_xm_snapshots(metric_id,observation_date,payload) VALUES(?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),collected_at=CURRENT_TIMESTAMP",
        [item.metricId,item.date,JSON.stringify(item)]);
    }
    return NextResponse.json({ok:true,metrics:series.filter(s=>s.values.length).length});
  } catch {
    return NextResponse.json({error:"No se pudo guardar el corte de XM."},{status:503});
  }
}
