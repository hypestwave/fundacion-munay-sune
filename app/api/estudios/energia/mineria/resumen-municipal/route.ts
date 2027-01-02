import { NextResponse } from "next/server";
import { getPool } from "@/src/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Coordinate = { department: string; municipality: string; latitude: number; longitude: number };

type Accumulator = {
  department: string;
  municipality: string;
  departmentNorm: string;
  municipalityNorm: string;
  titles: number;
  requests: number;
  total: number;
};

function normalizeName(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitList(value: unknown) {
  return String(value || "")
    .split(/[,;|/]+/)
    .map((item) => item.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim())
    .filter((item) => item.length >= 2);
}

export async function GET() {
  try {
    const pool = getPool();
    const [groupRows]: any = await pool.query(
      `SELECT layer_id AS layerId, departments, municipalities, COUNT(*) AS total
       FROM fms_energy_anm_mining_records
       WHERE municipalities IS NOT NULL AND TRIM(municipalities) <> ''
       GROUP BY layer_id, departments, municipalities`,
    );
    const [coordinateRows]: any = await pool.query(
      `SELECT department, municipality, latitude, longitude
       FROM fms_municipality_reference_points`,
    );
    const [sourceCounts]: any = await pool.query(
      `SELECT layer_id AS layerId, COUNT(*) AS total
       FROM fms_energy_anm_mining_records
       GROUP BY layer_id`,
    );
    const [syncRows]: any = await pool.execute(
      `SELECT source_url AS sourceUrl, source_date AS sourceDate, source_sha256 AS sourceHash,
              imported_rows AS importedRows, status, finished_at AS finishedAt
       FROM fms_energy_source_sync_runs
       WHERE source_key='ANM_MINING_CADASTRE'
       ORDER BY id DESC LIMIT 1`,
    );

    const coordinates = new Map<string, Coordinate>();
    const municipalityOnly = new Map<string, Coordinate>();
    const municipalityDepartments = new Map<string, Set<string>>();
    for (const row of coordinateRows) {
      const departmentNorm = normalizeName(row.department);
      const municipalityNorm = normalizeName(row.municipality);
      const coordinate = {
        department: String(row.department),
        municipality: String(row.municipality),
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
      };
      coordinates.set(`${departmentNorm}|${municipalityNorm}`, coordinate);
      const departmentSet = municipalityDepartments.get(municipalityNorm) || new Set<string>();
      departmentSet.add(departmentNorm);
      municipalityDepartments.set(municipalityNorm, departmentSet);
      if (departmentSet.size === 1) municipalityOnly.set(municipalityNorm, coordinate);
      else municipalityOnly.delete(municipalityNorm);
    }

    const aggregated = new Map<string, Accumulator>();
    const unmatched = new Map<string, number>();

    for (const row of groupRows) {
      const layerId = Number(row.layerId);
      const count = Number(row.total || 0);
      const departments = splitList(row.departments);
      const municipalities = splitList(row.municipalities);
      for (const rawMunicipality of municipalities) {
        const municipalityNorm = normalizeName(rawMunicipality);
        if (!municipalityNorm) continue;
        let coordinate: Coordinate | undefined;
        let departmentDisplay = departments[0] || "Departamento sin dato";
        let departmentNorm = normalizeName(departmentDisplay);

        if (departmentNorm) coordinate = coordinates.get(`${departmentNorm}|${municipalityNorm}`);
        if (!coordinate) {
          coordinate = municipalityOnly.get(municipalityNorm);
          if (coordinate) {
            departmentDisplay = coordinate.department;
            departmentNorm = normalizeName(departmentDisplay);
          }
        }
        if (!coordinate) {
          unmatched.set(`${departmentNorm || "SIN_DEP"}|${municipalityNorm}`, (unmatched.get(`${departmentNorm || "SIN_DEP"}|${municipalityNorm}`) || 0) + count);
          continue;
        }

        const key = `${departmentNorm}|${municipalityNorm}`;
        const current = aggregated.get(key) || {
          department: coordinate.department,
          municipality: coordinate.municipality,
          departmentNorm,
          municipalityNorm,
          titles: 0,
          requests: 0,
          total: 0,
        };
        if (layerId === 4) current.titles += count;
        else if (layerId === 2) current.requests += count;
        current.total += count;
        aggregated.set(key, current);
      }
    }

    const points = [...aggregated.values()]
      .map((item) => {
        const coordinate = coordinates.get(`${item.departmentNorm}|${item.municipalityNorm}`)!;
        return {
          department: item.department,
          municipality: item.municipality,
          latitude: coordinate.latitude,
          longitude: coordinate.longitude,
          titles: item.titles,
          requests: item.requests,
          total: item.total,
        };
      })
      .sort((a, b) => b.total - a.total);

    const departmentAggregation = new Map<string, { department: string; latitudeWeighted: number; longitudeWeighted: number; weight: number; titles: number; requests: number; total: number }>();
    for (const point of points) {
      const key = normalizeName(point.department) || point.department;
      const current = departmentAggregation.get(key) || {
        department: point.department,
        latitudeWeighted: 0,
        longitudeWeighted: 0,
        weight: 0,
        titles: 0,
        requests: 0,
        total: 0,
      };
      const weight = Math.max(1, point.total);
      current.latitudeWeighted += point.latitude * weight;
      current.longitudeWeighted += point.longitude * weight;
      current.weight += weight;
      current.titles += point.titles;
      current.requests += point.requests;
      current.total += point.total;
      departmentAggregation.set(key, current);
    }
    const departmentPoints = [...departmentAggregation.values()]
      .map((item) => ({
        department: item.department,
        latitude: item.latitudeWeighted / item.weight,
        longitude: item.longitudeWeighted / item.weight,
        titles: item.titles,
        requests: item.requests,
        total: item.total,
        municipalityCount: points.filter((point) => normalizeName(point.department) === normalizeName(item.department)).length,
      }))
      .sort((a, b) => b.total - a.total);

    const sourceTotals = { titles: 0, requests: 0, other: 0 };
    for (const row of sourceCounts) {
      if (Number(row.layerId) === 4) sourceTotals.titles = Number(row.total);
      else if (Number(row.layerId) === 2) sourceTotals.requests = Number(row.total);
      else sourceTotals.other += Number(row.total);
    }

    return NextResponse.json(
      {
        source: "ANM · Catastro minero (agregado municipal)",
        sourceUrl: "https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer",
        catalogUrl: "/api/estudios/energia/mineria/catalog",
        notice:
          "Cada burbuja agrega títulos y solicitudes en la cabecera municipal de referencia. Un expediente con varios municipios puede contarse en cada uno; la burbuja no es la ubicación exacta del título ni representa un polígono.",
        sourceTotals,
        matchedMunicipalities: points.length,
        departmentPoints,
        unmatchedGroups: [...unmatched.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 25)
          .map(([key, count]) => ({ key, count })),
        sync: syncRows[0] || null,
        points,
      },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch {
    return NextResponse.json(
      { error: "No se pudo construir el resumen municipal del catastro minero ANM." },
      { status: 503 },
    );
  }
}
