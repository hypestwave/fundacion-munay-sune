import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";
import { createMonthlyReportPdf } from "@/src/lib/monthly-report-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month") || "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "Indica un periodo con formato AAAA-MM." }, { status: 400 });
  try {
    const [rows]: any = await getPool().execute("SELECT report_json report FROM fms_observatory_monthly_reports WHERE report_month=?", [month]);
    if (!rows.length) return NextResponse.json({ error: "El informe mensual todavía no tiene un corte archivado." }, { status: 404 });
    const report = JSON.parse(rows[0].report);
    const pdf: Buffer = report._pdfBase64 ? Buffer.from(report._pdfBase64, "base64") : createMonthlyReportPdf(report);
    const disposition = request.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `${disposition}; filename=\"observatorio-ddhh-munay-sune-${month}.pdf\"`, "Cache-Control": "private, no-store", "X-Report-Month": month } });
  } catch (error) { return apiError(error); }
}
