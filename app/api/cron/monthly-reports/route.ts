import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { apiError } from "@/src/lib/api";
import { createMonthlyReportPdf } from "@/src/lib/monthly-report-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

function previousBogotaMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "";
  const year = Number(get("year")); const month = Number(get("month"));
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET no está configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const month = request.nextUrl.searchParams.get("month") || previousBogotaMonth();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "El periodo debe usar el formato AAAA-MM." }, { status: 400 });
  try {
    const db = getPool();
    const [rows]: any = await db.execute("SELECT report_json report FROM fms_observatory_monthly_reports WHERE report_month=?", [month]);
    if (!rows.length) return NextResponse.json({ ok: true, month, archived: false, message: "El periodo no tiene un corte mensual disponible todavía." });
    const report = JSON.parse(rows[0].report);
    const pdf = createMonthlyReportPdf(report);
    report._pdfBase64 = pdf.toString("base64");
    await db.execute("UPDATE fms_observatory_monthly_reports SET report_json=? WHERE report_month=?", [JSON.stringify(report), month]);
    return NextResponse.json({ ok: true, month, archived: true, bytes: pdf.byteLength, generatedAt: new Date().toISOString() });
  } catch (error) { return apiError(error); }
}
