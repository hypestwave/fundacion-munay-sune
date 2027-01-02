import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { syncExternalSource } from "@/src/lib/source-sync";
import { normalizeCatalogBatch, captureObservatorySnapshot } from "@/src/lib/observatory-monitoring";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET no está configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const [sources]: any = await getPool().execute("SELECT id,title FROM fms_observatory_sources WHERE active=1 ORDER BY id");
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
  try {
    const normalization=await normalizeCatalogBatch();
    const snapshot=await captureObservatorySnapshot(normalization);
    return NextResponse.json({ ok: results.every((row) => row.status !== "FAILED"), attempted: results.length, results, normalization, snapshot });
  } catch(error) {
    return NextResponse.json({ok:false,attempted:results.length,results,monitoringError:error instanceof Error?error.message:"No se pudo registrar el seguimiento."},{status:500});
  }
}
