import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:NextRequest) {
  try {
    const db=getPool(), month=request.nextUrl.searchParams.get("month");
    if(month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({error:"Mes inválido."},{status:400});
    if(month) {
      const [reports]:any=await db.execute("SELECT report_json report FROM fms_observatory_monthly_reports WHERE report_month=?",[month]);
      if (!reports.length) return NextResponse.json({error:"No hay corte para este mes."},{status:404});
      const report=JSON.parse(reports[0].report); delete report._pdfBase64;
      return NextResponse.json(report,{headers:{"Cache-Control":"no-store"}});
    }
    const [rows]:any=await db.query("SELECT snapshot_date date,metrics_json metrics,coverage_json coverage,alerts_json alerts FROM fms_observatory_metric_snapshots ORDER BY snapshot_date DESC LIMIT 30");
    const history=rows.map((r:any)=>({date:r.date,...JSON.parse(r.metrics),coverage:JSON.parse(r.coverage),alerts:JSON.parse(r.alerts)}));
    const [months]:any=await db.query("SELECT report_month month FROM fms_observatory_monthly_reports ORDER BY report_month DESC LIMIT 36");
    return NextResponse.json({latest:history[0]||null,history:history.map((h:any)=>({date:h.date,metrics:h.metrics})),reportMonths:months.map((m:any)=>m.month)},{headers:{"Cache-Control":"no-store"}});
  } catch(error){return apiError(error)}
}
