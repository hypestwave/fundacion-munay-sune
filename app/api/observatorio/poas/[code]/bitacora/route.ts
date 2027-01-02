import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { audit, currentUser } from "@/src/lib/auth";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const kinds = ["REUNION", "INTERCAMBIO", "VISITA", "SEGUIMIENTO", "ACUERDO", "OTRO"];
const validUrl = (value: string) => { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; } };

export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await currentUser();
    if (!user || !["ADMIN", "EDITOR"].includes(user.role)) return NextResponse.json({ error: "La bitácora de trabajo requiere sesión de edición." }, { status: 403 });
    const code = decodeURIComponent((await params).code).slice(0, 64);
    const [rows]: any = await getPool().execute(`SELECT l.id,l.interaction_kind kind,l.occurred_on occurredOn,l.title,l.summary,l.source_url sourceUrl,l.visibility,c.name community,l.created_at createdAt FROM fms_poa_interaction_logs l LEFT JOIN fms_communities c ON c.id=l.community_id JOIN fms_poas p ON p.id=l.poa_id WHERE p.code=? ORDER BY l.occurred_on DESC,l.id DESC`, [code]);
    return NextResponse.json({ rows });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await currentUser();
    if (!user || !["ADMIN", "EDITOR"].includes(user.role)) return NextResponse.json({ error: "Se requiere rol editor." }, { status: 403 });
    const code = decodeURIComponent((await params).code).slice(0, 64);
    const body = await request.json();
    const kind = String(body.kind || "INTERCAMBIO").toUpperCase();
    const title = String(body.title || "").trim().slice(0, 220);
    const summary = String(body.summary || "").trim().slice(0, 5000);
    const occurredOn = String(body.occurredOn || "");
    const sourceUrl = String(body.sourceUrl || "").trim().slice(0, 1000) || null;
    const communityId = body.communityId ? Number(body.communityId) : null;
    const visibility = body.visibility === "PUBLIC" ? "PUBLIC" : "INTERNAL";
    if (!kinds.includes(kind) || !title || !summary || !/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return NextResponse.json({ error: "Completa tipo, fecha, título y resumen de la interacción." }, { status: 400 });
    if (sourceUrl && !validUrl(sourceUrl)) return NextResponse.json({ error: "La fuente debe usar una URL http o https válida." }, { status: 400 });
    if (visibility === "PUBLIC" && user.role !== "ADMIN") return NextResponse.json({ error: "Solo administración puede publicar una nota en la ficha pública." }, { status: 403 });
    const db = getPool();
    const [poas]: any = await db.execute("SELECT id FROM fms_poas WHERE code=? LIMIT 1", [code]);
    if (!poas.length) return NextResponse.json({ error: "POA no encontrado." }, { status: 404 });
    if (communityId) {
      const [links]: any = await db.execute("SELECT id FROM fms_poa_communities WHERE poa_id=? AND community_id=? LIMIT 1", [poas[0].id, communityId]);
      if (!links.length) return NextResponse.json({ error: "La comunidad no está vinculada a este POA." }, { status: 422 });
    }
    const [result]: any = await db.execute("INSERT INTO fms_poa_interaction_logs(poa_id,community_id,interaction_kind,occurred_on,title,summary,source_url,visibility,created_by) VALUES(?,?,?,?,?,?,?,?,?)", [poas[0].id, communityId, kind, occurredOn, title, summary, sourceUrl, visibility, user.id]);
    await audit(user.id, "POA_COMMUNITY_LOG_CREATED", "poa", String(code), { logId: result.insertId, kind, visibility });
    return NextResponse.json({ ok: true, id: result.insertId, visibility }, { status: 201 });
  } catch (error) { return apiError(error); }
}
