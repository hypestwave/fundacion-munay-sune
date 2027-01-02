import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/src/lib/db";
import {
  IDEAM_PRECIPITATION_METRIC_ID,
  IDEAM_PRECIPITATION_SOURCE_KEY,
  IDEAM_STATION_SOURCE_KEY,
  ideamBogotaToday,
} from "@/src/lib/energy-ideam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_RANGE_DAYS = 366;

function isMissingTable(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR";
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function shiftDate(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

function countDays(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate, "Fecha inválida.");
const querySchema = z.object({
  estacion: z.string().trim().regex(/^[0-9A-Za-z_-]{1,32}$/, "Código de estación inválido."),
  desde: dateSchema.optional(),
  hasta: dateSchema.optional(),
  dias: z.coerce.number().int().min(1).max(MAX_RANGE_DAYS).optional(),
});

function round6(value: number | null) {
  return value == null ? null : Math.round(value * 1e6) / 1e6;
}

function numeric(value: unknown) {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    estacion: params.get("estacion") ?? "",
    desde: params.get("desde") || undefined,
    hasta: params.get("hasta") || undefined,
    dias: params.get("dias") || undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Parámetros inválidos: usa una estación válida y fechas YYYY-MM-DD." }, { status: 400 });
  }
  const { estacion } = parsed.data;
  const today = ideamBogotaToday();
  const to = parsed.data.hasta || today;
  const from = parsed.data.desde || shiftDate(to, -(parsed.data.dias ?? 30) + 1);
  if (from > to) {
    return NextResponse.json({ error: "La fecha inicial no puede ser posterior a la final." }, { status: 400 });
  }
  if (countDays(from, to) > MAX_RANGE_DAYS) {
    return NextResponse.json({ error: `El rango máximo es de ${MAX_RANGE_DAYS} días.` }, { status: 400 });
  }

  try {
    const pool = getPool();
    const [stationRows]: any = await pool.execute(
      "SELECT station_code AS stationCode,station_name AS stationName,category,technology,status,department,municipality,altitude_m AS altitudeM,latitude,longitude,operating_area AS operatingArea,stream_name AS streamName,hydrological_area AS hydrologicalArea,hydrological_zone AS hydrologicalZone,hydrological_subzone AS hydrologicalSubzone,managing_entity AS managingEntity,installed_on AS installedOn,suspended_on AS suspendedOn,captured_at AS capturedAt FROM fms_energy_ideam_stations WHERE station_code=? LIMIT 1",
      [estacion],
    );
    const stationRow = stationRows[0];
    const station = stationRow
      ? {
          ...stationRow,
          altitudeM: numeric(stationRow.altitudeM),
          latitude: numeric(stationRow.latitude),
          longitude: numeric(stationRow.longitude),
        }
      : null;

    const [observationRows]: any = await pool.execute(
      "SELECT sensor_code AS sensorCode,observed_on AS observedOn,unit,sensor_description AS sensorDescription,aggregate_value AS aggregateValue,mean_value AS meanValue,minimum_value AS minimumValue,maximum_value AS maximumValue,sample_count AS sampleCount,first_sample_at AS firstSampleAt,last_sample_at AS lastSampleAt,record_sha256 AS recordHash,captured_at AS capturedAt FROM fms_energy_ideam_observations WHERE metric_id=? AND station_code=? AND observed_on BETWEEN ? AND ? ORDER BY sensor_code ASC,observed_on ASC",
      [IDEAM_PRECIPITATION_METRIC_ID, estacion, from, to],
    );
    if (!station && !observationRows.length) {
      return NextResponse.json({ error: "Estación no encontrada o sin observaciones sincronizadas." }, { status: 404 });
    }

    const dates: string[] = [];
    for (let date = from; date <= to; date = shiftDate(date, 1)) dates.push(date);

    const bySensor = new Map<string, Map<string, any>>();
    for (const row of observationRows) {
      const sensorCode = String(row.sensorCode);
      if (!bySensor.has(sensorCode)) bySensor.set(sensorCode, new Map());
      bySensor.get(sensorCode)!.set(String(row.observedOn).slice(0, 10), row);
    }

    const series = [...bySensor.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "en"))
      .map(([sensorCode, rowsByDate]) => {
        const sampleRow = rowsByDate.values().next().value as any;
        const points = dates.map((date) => {
          const row = rowsByDate.get(date);
          if (!row) {
            return {
              date,
              missing: true,
              totalMm: null,
              meanMm: null,
              minMm: null,
              maxMm: null,
              sampleCount: 0,
              firstSampleAt: null,
              lastSampleAt: null,
            };
          }
          return {
            date,
            missing: false,
            totalMm: round6(numeric(row.aggregateValue)),
            meanMm: round6(numeric(row.meanValue)),
            minMm: round6(numeric(row.minimumValue)),
            maxMm: round6(numeric(row.maximumValue)),
            sampleCount: Math.max(0, Math.floor(Number(row.sampleCount) || 0)),
            firstSampleAt: row.firstSampleAt || null,
            lastSampleAt: row.lastSampleAt || null,
          };
        });
        const observed = points.filter((point) => !point.missing);
        const totals = observed.map((point) => point.totalMm).filter((value): value is number => value != null);
        return {
          sensorCode,
          unit: sampleRow?.unit || null,
          sensorDescription: sampleRow?.sensorDescription || null,
          observedDays: observed.length,
          missingDays: points.length - observed.length,
          totalSamples: observed.reduce((sum, point) => sum + point.sampleCount, 0),
          sumDailyMm: round6(totals.reduce((sum, value) => sum + value, 0)),
          meanDailyMm: totals.length ? round6(totals.reduce((sum, value) => sum + value, 0) / totals.length) : null,
          minDailyMm: totals.length ? round6(Math.min(...totals)) : null,
          maxDailyMm: totals.length ? round6(Math.max(...totals)) : null,
          lastSampleAt: observed.length ? observed[observed.length - 1].lastSampleAt : null,
          points,
        };
      });

    const [stationSync]: any = await pool.execute(
      "SELECT source_url AS sourceUrl,source_sha256 AS sourceHash,imported_rows AS importedRows,status,message,finished_at AS finishedAt FROM fms_energy_source_sync_runs WHERE source_key=? ORDER BY id DESC LIMIT 1",
      [IDEAM_STATION_SOURCE_KEY],
    );
    const [precipitationSync]: any = await pool.execute(
      "SELECT source_url AS sourceUrl,source_date AS sourceDate,source_sha256 AS sourceHash,imported_rows AS importedRows,status,message,finished_at AS finishedAt FROM fms_energy_source_sync_runs WHERE source_key=? ORDER BY id DESC LIMIT 1",
      [IDEAM_PRECIPITATION_SOURCE_KEY],
    );
    const warnings = [
      "Serie de observación puntual de una estación IDEAM: no se interpola ni se usa para estimar la lluvia de un área o proyecto.",
      "El valor diario es la suma de registros cada 10 minutos (mm) publicados por IDEAM con control de calidad básico OMM; revisa la serie original antes de usos sensibles.",
      "Los huecos (días sin dato) se muestran vacíos y no se rellenan.",
    ];
    if (!series.length) warnings.push("No hay observaciones sincronizadas para esta estación en el rango solicitado.");
    else if (series.some((item) => item.missingDays > 0)) warnings.push("La serie contiene días sin dato (huecos) dentro del rango solicitado.");

    return NextResponse.json(
      {
        source: "IDEAM · Precipitación cada 10 minutos (agregado diario)",
        sourceUrl: "https://www.datos.gov.co/d/s54a-sgyg",
        stationCatalogUrl: "https://www.datos.gov.co/d/hp9r-jxuu",
        license: "CC BY-SA 4.0",
        attribution: "IDEAM · Datos Abiertos Colombia",
        metricId: IDEAM_PRECIPITATION_METRIC_ID,
        unit: "mm",
        range: { from, to, days: dates.length },
        station,
        warnings,
        sync: { stations: stationSync[0] || null, precipitation: precipitationSync[0] || null },
        series,
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json(
        { error: "Las tablas IDEAM no están disponibles. Aplica la migración 0025 y sincroniza las observaciones." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "No se pudo consultar la serie IDEAM." }, { status: 503 });
  }
}
