import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { currentUser } from "@/src/lib/auth";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser();
    if (!user || !["ADMIN", "EDITOR", "ANALYST", "READER"].includes(user.role)) return NextResponse.json({ error: "Inicia sesión para consultar contenido local." }, { status: 401 });
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: "Fuente inválida." }, { status: 400 });
    const q = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 160);
    const limit = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 25));
    const offset = Math.max(0, Number(request.nextUrl.searchParams.get("offset")) || 0);
    const where = q ? "AND payload LIKE ?" : "";
    const paramsList: any[] = q ? [id, `%${q}%`, limit, offset] : [id, limit, offset];
    const [rows]: any = await getPool().execute(`SELECT external_key externalKey,payload,source_updated_at sourceUpdatedAt,fetched_at fetchedAt FROM fms_source_records WHERE source_id=? ${where} ORDER BY fetched_at DESC,external_key LIMIT ? OFFSET ?`, paramsList);
    const [[count]]: any = await getPool().execute(`SELECT COUNT(*) total FROM fms_source_records WHERE source_id=? ${where}`, q ? [id, `%${q}%`] : [id]);
    return NextResponse.json({ rows: rows.map((row: any) => ({ ...row, payload: (() => { try { return JSON.parse(row.payload); } catch { return row.payload; } })() })), total: Number(count.total), limit, offset });
  } catch (error) { return apiError(error); }
}
