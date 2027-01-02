import { NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const pool = getPool();
    const [rows]: any = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.sector,
         p.technology,
         p.phase,
         p.department,
         p.municipality,
         COALESCE(p.latitude, m.latitude) AS latitude,
         COALESCE(p.longitude, m.longitude) AS longitude,
         CASE
           WHEN p.latitude IS NOT NULL AND p.longitude IS NOT NULL THEN 'PROJECT'
           WHEN m.dane_municipality IS NOT NULL THEN 'MUNICIPALITY'
           ELSE NULL
         END AS locationPrecision,
         p.capacity_mw AS capacityMw,
         p.generation_type AS generationType,
         p.resource,
         p.external_id AS externalId,
         p.registered_on AS registeredOn,
         p.construction_start_date AS constructionStartDate,
         p.operation_date AS operationDate,
         p.source_url AS sourceUrl,
         p.source_date AS sourceDate
       FROM fms_energy_studies_projects p
       LEFT JOIN fms_municipality_reference_points m
         ON CONVERT(m.municipality USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(p.municipality USING utf8mb4) COLLATE utf8mb4_unicode_ci
        AND CONVERT(m.department USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(p.department USING utf8mb4) COLLATE utf8mb4_unicode_ci
       WHERE p.sector = 'Generación eléctrica'
         AND COALESCE(p.latitude, m.latitude) IS NOT NULL
         AND COALESCE(p.longitude, m.longitude) IS NOT NULL
       ORDER BY p.capacity_mw DESC, p.name ASC`,
    );

    const projects = rows.map((row: any) => ({
      ...row,
      id: Number(row.id),
      capacityMw: row.capacityMw == null ? null : Number(row.capacityMw),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
    }));

    return NextResponse.json(
      {
        source: "UPME · Registro de Proyectos de Generación",
        sourceUrl: "https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/",
        attribution: "UPME · Registro de Proyectos de Generación",
        notice:
          "Los puntos UPME se ubican en la cabecera municipal de referencia cuando el proyecto no tiene coordenada propia. Representan proyectos registrados, no generación actual de la planta.",
        count: projects.length,
        projects,
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch {
    return NextResponse.json(
      { error: "No se pudieron consultar los proyectos UPME georreferenciados." },
      { status: 503 },
    );
  }
}
