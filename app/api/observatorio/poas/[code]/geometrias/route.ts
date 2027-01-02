import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";
import { audit, currentUser } from "@/src/lib/auth";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Geometry = { type: "Polygon" | "MultiPolygon"; coordinates: any };
const validUrl = (value: string) => { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; } };
const validPosition = (value: any) => Array.isArray(value) && value.length >= 2 && Number.isFinite(Number(value[0])) && Number.isFinite(Number(value[1])) && Number(value[0]) >= -180 && Number(value[0]) <= 180 && Number(value[1]) >= -90 && Number(value[1]) <= 90;
function validRing(ring: any) { return Array.isArray(ring) && ring.length >= 4 && ring.every(validPosition) && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]; }
function validPolygon(polygon: any) { return Array.isArray(polygon) && polygon.length > 0 && polygon.every(validRing); }
function validGeometry(value: any): value is Geometry {
  if (!value || !["Polygon", "MultiPolygon"].includes(value.type)) return false;
  return value.type === "Polygon" ? validPolygon(value.coordinates) : Array.isArray(value.coordinates) && value.coordinates.length > 0 && value.coordinates.every(validPolygon);
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await currentUser();
    const code = decodeURIComponent((await params).code).slice(0, 64);
    const db = getPool();
    const visibility = user && ["ADMIN", "EDITOR"].includes(user.role) ? "" : "AND g.visibility='PUBLIC'";
    const [rows]: any = await db.execute(`SELECT g.id,g.label,g.geometry_type geometryType,g.geojson_payload geojson,g.source_url sourceUrl,g.precision_note precisionNote,g.visibility,g.created_at createdAt,c.name community FROM fms_poa_geometries g JOIN fms_poas p ON p.id=g.poa_id LEFT JOIN fms_communities c ON c.id=g.community_id WHERE p.code=? ${visibility} ORDER BY g.created_at DESC`, [code]);
    return NextResponse.json({ rows: rows.map((row: any) => ({ ...row, geojson: JSON.parse(row.geojson) })) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await currentUser();
    if (!user || !["ADMIN", "EDITOR"].includes(user.role)) return NextResponse.json({ error: "Se requiere rol editor." }, { status: 403 });
    const code = decodeURIComponent((await params).code).slice(0, 64);
    const body = await request.json();
    const label = String(body.label || "").trim().slice(0, 240);
    const precisionNote = String(body.precisionNote || "").trim().slice(0, 220);
    const sourceUrl = String(body.sourceUrl || "").trim().slice(0, 1000) || null;
    const communityId = body.communityId ? Number(body.communityId) : null;
    const visibility = body.visibility === "PUBLIC" ? "PUBLIC" : "INTERNAL";
    const geometry = body.geometry;
    if (!label || !precisionNote || !validGeometry(geometry)) return NextResponse.json({ error: "La geometría debe ser un polígono GeoJSON válido, cerrado y con coordenadas [longitud, latitud]." }, { status: 400 });
    if (JSON.stringify(geometry).length > 600000) return NextResponse.json({ error: "El polígono supera el límite de tamaño. Simplifica la geometría." }, { status: 413 });
    if (sourceUrl && !validUrl(sourceUrl)) return NextResponse.json({ error: "La fuente debe usar una URL http o https válida." }, { status: 400 });
    if (visibility === "PUBLIC" && (user.role !== "ADMIN" || !sourceUrl)) return NextResponse.json({ error: "Solo administración puede publicar una geometría y debe registrar su fuente." }, { status: 403 });
    const db = getPool();
    const [poas]: any = await db.execute("SELECT id FROM fms_poas WHERE code=? LIMIT 1", [code]);
    if (!poas.length) return NextResponse.json({ error: "POA no encontrado." }, { status: 404 });
    if (communityId) {
      const [links]: any = await db.execute("SELECT id FROM fms_poa_communities WHERE poa_id=? AND community_id=? LIMIT 1", [poas[0].id, communityId]);
      if (!links.length) return NextResponse.json({ error: "La comunidad no está vinculada a este POA." }, { status: 422 });
    }
    const [result]: any = await db.execute("INSERT INTO fms_poa_geometries(poa_id,community_id,label,geometry_type,geojson_payload,source_url,precision_note,visibility,created_by) VALUES(?,?,?,?,?,?,?,?,?)", [poas[0].id, communityId, label, geometry.type, JSON.stringify(geometry), sourceUrl, precisionNote, visibility, user.id]);
    await audit(user.id, "POA_GEOMETRY_CREATED", "poa", String(code), { geometryId: result.insertId, geometryType: geometry.type, visibility });
    return NextResponse.json({ ok: true, id: result.insertId, visibility }, { status: 201 });
  } catch (error) { return apiError(error); }
}
