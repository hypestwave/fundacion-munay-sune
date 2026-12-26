import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { syncExternalSource } from "@/src/lib/source-sync";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const cronSecret = process.env.CRON_SECRET;
  const isCron = Boolean(cronSecret && request.headers.get("authorization") === `Bearer ${cronSecret}`);
  if (!isCron && (!user || user.role !== "ADMIN")) return NextResponse.json({ error: "La actualización de fuentes requiere rol administrador." }, { status: 403 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: "Fuente inválida." }, { status: 400 });
  const result = await syncExternalSource(id, user?.id ?? null);
  return NextResponse.json(result.body, { status: result.httpStatus });
}
