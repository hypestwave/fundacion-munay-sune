import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { syncExternalSource } from "@/src/lib/source-sync";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET no está configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const [sources]: any = await getPool().execute("SELECT id,title FROM observatory_sources WHERE active=1 AND connector='SOCRATA' ORDER BY id");
  const results = [];
  for (const source of sources) {
    try {
      const result = await syncExternalSource(Number(source.id), null);
      const body: any = result.body;
      results.push({ sourceId: source.id, title: source.title, status: result.httpStatus === 200 ? body.status : "FAILED", received: body.received ?? 0, error: result.httpStatus === 200 ? undefined : body.error });
    } catch (error) {
      results.push({ sourceId: source.id, title: source.title, status: "FAILED", error: error instanceof Error ? error.message : "Falló la solicitud." });
    }
  }
  return NextResponse.json({ ok: results.every((row) => row.status !== "FAILED"), attempted: results.length, results });
}
