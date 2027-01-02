import { NextResponse } from "next/server";
import { colombiaYesterday, fetchXmSeries, xmMetrics, type XmSeries } from "@/src/lib/energy-xm";
import { getPool } from "@/src/lib/db";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const date=colombiaYesterday();
    let series:XmSeries[]=[];
    try {
      const start=new Date(Date.parse(date)-7*86400000).toISOString().slice(0,10);
      const [rows]=await getPool().query<import("mysql2").RowDataPacket[]>("SELECT payload FROM fms_energy_xm_snapshots WHERE observation_date BETWEEN ? AND ? ORDER BY observation_date DESC",[start,date]);
      const seen=new Set<string>();
      for(const row of rows){const item=JSON.parse(row.payload) as XmSeries;if(!seen.has(item.metricId)){series.push(item);seen.add(item.metricId);}}
    } catch { /* The live source remains available before migration. */ }
    if (!xmMetrics.every(m=>series.some(s=>s.metricId===m.id))) series=await fetchXmSeries(date);
    return NextResponse.json({scope:"SIN · sistema nacional",series,source:"https://sinergox.xm.com.co/",retrievedAt:new Date().toISOString()},
      {headers:{"Cache-Control":"public, s-maxage=3600, stale-while-revalidate=3600"}});
  } catch {
    return NextResponse.json({error:"La fuente XM no está disponible en este momento."},{status:503});
  }
}
