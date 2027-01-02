import { createHash } from "node:crypto";
import { getPool } from "./db";

export const IDEAM_STATION_SOURCE_KEY = "IDEAM_STATIONS";
export const IDEAM_PRECIPITATION_SOURCE_KEY = "IDEAM_PRECIPITATION";
export const IDEAM_STATION_SOURCE_URL = "https://www.datos.gov.co/resource/hp9r-jxuu.json";
export const IDEAM_PRECIPITATION_SOURCE_URL = "https://www.datos.gov.co/resource/s54a-sgyg.json";
export const IDEAM_PRECIPITATION_METRIC_ID = "PRECIPITACION";
const STATION_PAGE_SIZE = 5000;
const STATION_REFRESH_MS = 6 * 24 * 60 * 60 * 1000;
const MAX_STATIONS = 100000;
const PRECIPITATION_WINDOW_DAYS = 3;
const PRECIPITATION_CHUNK_DAYS = 7;
const PRECIPITATION_PAGE_LIMIT = 50000;
const DEFAULT_RETENTION_DAYS = 730;

const STATION_FIELDS = [
  "codigo",
  "nombre",
  "categoria",
  "tecnologia",
  "estado",
  "departamento",
  "municipio",
  "altitud",
  "longitud",
  "latitud",
  "fecha_instalacion",
  "fecha_suspension",
  "area_operativa",
  "corriente",
  "area_hidrografica",
  "zona_hidrografica",
  "subzona_hidrografica",
  "entidad",
].join(",");

type StationRecord = {
  stationCode: string;
  stationName: string | null;
  category: string | null;
  technology: string | null;
  status: string | null;
  department: string | null;
  municipality: string | null;
  altitudeM: number | null;
  latitude: number | null;
  longitude: number | null;
  operatingArea: string | null;
  streamName: string | null;
  hydrologicalArea: string | null;
  hydrologicalZone: string | null;
  hydrologicalSubzone: string | null;
  managingEntity: string | null;
  installedOn: string | null;
  suspendedOn: string | null;
  recordHash: string;
};

type ObservationRecord = {
  metricId: string;
  stationCode: string;
  sensorCode: string;
  observedOn: string;
  unit: string | null;
  sensorDescription: string | null;
  aggregateValue: number | null;
  meanValue: number | null;
  minimumValue: number | null;
  maximumValue: number | null;
  sampleCount: number;
  firstSampleAt: string | null;
  lastSampleAt: string | null;
  recordHash: string;
};

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function text(value: unknown, max = 240): string | null {
  if (value == null) return null;
  const cleaned = String(value).replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

function decimal(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === "string" && !value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Math.abs(parsed) > 1e12) return null;
  return parsed;
}

function coordinate(value: unknown, limit: number): number | null {
  const parsed = decimal(value);
  return parsed != null && Math.abs(parsed) <= limit ? parsed : null;
}

function validDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value ? value : null;
}

function parseDateOnly(value: unknown): string | null {
  const raw = text(value, 40);
  if (!raw) return null;
  const local = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (local) return validDate(`${local[3]}-${local[2]}-${local[1]}`);
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? validDate(iso[1]) : null;
}

function toSqlDateTime(value: unknown): string | null {
  const raw = text(value, 40);
  if (!raw) return null;
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/);
  if (!match || !validDate(match[1])) return null;
  return `${match[1]} ${match[2]}`;
}

function addDays(date: string, days: number) {
  const parsed = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed)) throw new Error("IDEAM_DATE_INVALID");
  return new Date(parsed + days * 86400000).toISOString().slice(0, 10);
}

export function ideamBogotaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function normalizeDateRange(from: string, to: string) {
  const start = validDate(from);
  const end = validDate(to);
  if (!start || !end || start > end) throw new Error("IDEAM_DATE_RANGE_INVALID");
  return { from: start, to: end };
}

function stationPayload(record: Omit<StationRecord, "recordHash">) {
  return {
    stationCode: record.stationCode,
    stationName: record.stationName,
    category: record.category,
    technology: record.technology,
    status: record.status,
    department: record.department,
    municipality: record.municipality,
    altitudeM: record.altitudeM,
    latitude: record.latitude,
    longitude: record.longitude,
    operatingArea: record.operatingArea,
    streamName: record.streamName,
    hydrologicalArea: record.hydrologicalArea,
    hydrologicalZone: record.hydrologicalZone,
    hydrologicalSubzone: record.hydrologicalSubzone,
    managingEntity: record.managingEntity,
    installedOn: record.installedOn,
    suspendedOn: record.suspendedOn,
  };
}

function safeStation(row: Record<string, unknown>): StationRecord | null {
  const stationCode = text(row.codigo, 32);
  if (!stationCode) return null;
  const base: Omit<StationRecord, "recordHash"> = {
    stationCode,
    stationName: text(row.nombre, 240),
    category: text(row.categoria, 120),
    technology: text(row.tecnologia, 160),
    status: text(row.estado, 120),
    department: text(row.departamento, 120),
    municipality: text(row.municipio, 160),
    altitudeM: decimal(row.altitud),
    latitude: coordinate(row.latitud, 90),
    longitude: coordinate(row.longitud, 180),
    operatingArea: text(row.area_operativa, 180),
    streamName: text(row.corriente, 180),
    hydrologicalArea: text(row.area_hidrografica, 180),
    hydrologicalZone: text(row.zona_hidrografica, 180),
    hydrologicalSubzone: text(row.subzona_hidrografica, 240),
    managingEntity: text(row.entidad, 240),
    installedOn: parseDateOnly(row.fecha_instalacion),
    suspendedOn: parseDateOnly(row.fecha_suspension),
  };
  return { ...base, recordHash: sha256(JSON.stringify(base)) };
}

function safeObservation(row: Record<string, unknown>): ObservationRecord | null {
  const stationCode = text(row.codigoestacion, 32);
  const sensorCode = text(row.codigosensor, 48);
  const observedOn = validDate(String(row.dia ?? row.observed_on ?? "").slice(0, 10));
  if (!stationCode || !sensorCode || !observedOn) return null;
  const sampleRaw = Number(row.n ?? row.sample_count);
  const base: Omit<ObservationRecord, "recordHash"> = {
    metricId: IDEAM_PRECIPITATION_METRIC_ID,
    stationCode,
    sensorCode,
    observedOn,
    unit: text(row.unidadmedida, 32),
    sensorDescription: text(row.descripcionsensor, 160),
    aggregateValue: decimal(row.total),
    meanValue: decimal(row.prom),
    minimumValue: decimal(row.minimo),
    maximumValue: decimal(row.maximo),
    sampleCount: Number.isFinite(sampleRaw) && sampleRaw > 0 ? Math.floor(sampleRaw) : 0,
    firstSampleAt: toSqlDateTime(row.primera),
    lastSampleAt: toSqlDateTime(row.ultima),
  };
  return { ...base, recordHash: sha256(JSON.stringify(base)) };
}

function observationPayload(record: Omit<ObservationRecord, "recordHash">) {
  return {
    metricId: record.metricId,
    stationCode: record.stationCode,
    sensorCode: record.sensorCode,
    observedOn: record.observedOn,
    unit: record.unit,
    sensorDescription: record.sensorDescription,
    aggregateValue: record.aggregateValue,
    meanValue: record.meanValue,
    minimumValue: record.minimumValue,
    maximumValue: record.maximumValue,
    sampleCount: record.sampleCount,
    firstSampleAt: record.firstSampleAt,
    lastSampleAt: record.lastSampleAt,
  };
}

async function fetchJson(url: URL | string, timeoutMs = 55000) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "MunaySuneAtlas/1.0 (+https://fundacion-munay-sune.vercel.app)",
    },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(`IDEAM_HTTP_${response.status}`);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("IDEAM_JSON_INVALID");
  }
  return { data, bytes: raw.length };
}

async function fetchStationCatalog() {
  const countUrl = new URL(IDEAM_STATION_SOURCE_URL);
  countUrl.searchParams.set("$select", "count(*) as total");
  const countResult = await fetchJson(countUrl, 30000);
  const countRows = countResult.data;
  if (!Array.isArray(countRows)) throw new Error("IDEAM_STATION_COUNT_INVALID");
  const total = Number((countRows[0] as Record<string, unknown>)?.total);
  if (!Number.isFinite(total) || total <= 0) throw new Error("IDEAM_STATION_COUNT_INVALID");
  if (total > MAX_STATIONS) throw new Error("IDEAM_STATION_CATALOG_TOO_LARGE");

  const offsets: number[] = [];
  for (let offset = 0; offset < total; offset += STATION_PAGE_SIZE) offsets.push(offset);
  const pages = await Promise.all(
    offsets.map(async (offset) => {
      const url = new URL(IDEAM_STATION_SOURCE_URL);
      url.searchParams.set("$select", `${STATION_FIELDS},:id`);
      url.searchParams.set("$order", ":id ASC");
      url.searchParams.set("$limit", String(STATION_PAGE_SIZE));
      url.searchParams.set("$offset", String(offset));
      const result = await fetchJson(url, 55000);
      if (!Array.isArray(result.data)) throw new Error("IDEAM_STATION_PAGE_INVALID");
      return { rows: result.data as Record<string, unknown>[], bytes: result.bytes };
    }),
  );
  const rows = pages.flatMap((page) => page.rows);
  if (rows.length < total) throw new Error("IDEAM_STATION_CATALOG_INCOMPLETE");

  const byCode = new Map<string, StationRecord>();
  let duplicates = 0;
  let conflicts = 0;
  for (const row of rows) {
    const record = safeStation(row);
    if (!record) continue;
    const previous = byCode.get(record.stationCode);
    if (previous) {
      duplicates += 1;
      if (previous.recordHash !== record.recordHash) conflicts += 1;
      continue;
    }
    byCode.set(record.stationCode, record);
  }
  const stations = [...byCode.values()].sort((a, b) => a.stationCode.localeCompare(b.stationCode, "en"));
  if (!stations.length) throw new Error("IDEAM_STATION_CATALOG_EMPTY");
  const sourceHash = sha256(stations.map((station) => `${station.stationCode}:${station.recordHash}`).join("\n"));
  const bytes = countResult.bytes + pages.reduce((sum, page) => sum + page.bytes, 0);
  return { stations, totalRows: rows.length, expectedRows: total, duplicates, conflicts, sourceHash, bytes };
}

export async function syncIdeamStations(force = false, poolOverride?: any) {
  const pool = poolOverride || getPool();
  const [recent]: any = await pool.execute(
    "SELECT finished_at FROM fms_energy_source_sync_runs WHERE source_key=? AND status='SUCCEEDED' ORDER BY finished_at DESC LIMIT 1",
    [IDEAM_STATION_SOURCE_KEY],
  );
  if (!force && recent[0]?.finished_at && Date.now() - new Date(recent[0].finished_at).valueOf() < STATION_REFRESH_MS) {
    return { status: "FRESH", lastSync: recent[0].finished_at };
  }

  const startedAt = new Date();
  const catalog = await fetchStationCatalog();
  const [existingRun]: any = await pool.execute(
    "SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? AND status='SUCCEEDED' LIMIT 1",
    [IDEAM_STATION_SOURCE_KEY, catalog.sourceHash],
  );
  if (existingRun.length) {
    return {
      status: "UNCHANGED",
      stations: catalog.stations.length,
      totalRows: catalog.totalRows,
      duplicates: catalog.duplicates,
      conflicts: catalog.conflicts,
      sourceHash: catalog.sourceHash,
      bytes: catalog.bytes,
    };
  }

  const [runInsert]: any = await pool.execute(
    "INSERT INTO fms_energy_source_sync_runs(source_key,source_url,source_sha256,file_size_bytes,imported_rows,status) VALUES(?,?,?,?,?,'RUNNING') ON DUPLICATE KEY UPDATE source_url=VALUES(source_url),file_size_bytes=VALUES(file_size_bytes),imported_rows=VALUES(imported_rows),status='RUNNING',message=NULL,started_at=CURRENT_TIMESTAMP,finished_at=NULL",
    [IDEAM_STATION_SOURCE_KEY, IDEAM_STATION_SOURCE_URL, catalog.sourceHash, catalog.bytes, catalog.stations.length],
  );
  const [runRows]: any = await pool.execute(
    "SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? LIMIT 1",
    [IDEAM_STATION_SOURCE_KEY, catalog.sourceHash],
  );
  const runId = runRows[0]?.id || runInsert.insertId;

  const [previousRows]: any = await pool.execute("SELECT station_code, record_sha256 FROM fms_energy_ideam_stations");
  const previous = new Map<string, string>(
    previousRows.map((row: any) => [String(row.station_code), String(row.record_sha256)] as [string, string]),
  );
  const changed = catalog.stations.filter((station) => previous.get(station.stationCode) !== station.recordHash);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (let offset = 0; offset < changed.length; offset += 300) {
      const batch = changed.slice(offset, offset + 300);
      const stationValues = batch.flatMap((station) => [
        station.stationCode,
        station.stationName,
        station.category,
        station.technology,
        station.status,
        station.department,
        station.municipality,
        station.altitudeM,
        station.latitude,
        station.longitude,
        station.operatingArea,
        station.streamName,
        station.hydrologicalArea,
        station.hydrologicalZone,
        station.hydrologicalSubzone,
        station.managingEntity,
        station.installedOn,
        station.suspendedOn,
        IDEAM_STATION_SOURCE_URL,
        station.recordHash,
        startedAt,
      ]);
      const placeholders = batch.map(() => "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").join(",");
      await connection.query(
        `INSERT INTO fms_energy_ideam_stations(station_code,station_name,category,technology,status,department,municipality,altitude_m,latitude,longitude,operating_area,stream_name,hydrological_area,hydrological_zone,hydrological_subzone,managing_entity,installed_on,suspended_on,source_url,record_sha256,captured_at) VALUES ${placeholders} ON DUPLICATE KEY UPDATE station_name=VALUES(station_name),category=VALUES(category),technology=VALUES(technology),status=VALUES(status),department=VALUES(department),municipality=VALUES(municipality),altitude_m=VALUES(altitude_m),latitude=VALUES(latitude),longitude=VALUES(longitude),operating_area=VALUES(operating_area),stream_name=VALUES(stream_name),hydrological_area=VALUES(hydrological_area),hydrological_zone=VALUES(hydrological_zone),hydrological_subzone=VALUES(hydrological_subzone),managing_entity=VALUES(managing_entity),installed_on=VALUES(installed_on),suspended_on=VALUES(suspended_on),source_url=VALUES(source_url),record_sha256=VALUES(record_sha256),captured_at=VALUES(captured_at)`,
        stationValues,
      );
      const snapshotRows = batch.map((station) => [
        station.stationCode,
        station.recordHash,
        JSON.stringify(stationPayload(station)),
        IDEAM_STATION_SOURCE_URL,
        startedAt,
      ]);
      const snapshotPlaceholders = batch.map(() => "(?,?,?,?,?)").join(",");
      await connection.query(
        `INSERT IGNORE INTO fms_energy_ideam_station_snapshots(station_code,record_sha256,safe_payload,source_url,captured_at) VALUES ${snapshotPlaceholders}`,
        snapshotRows.flat(),
      );
    }
    await connection.execute(
      "UPDATE fms_energy_source_sync_runs SET status='SUCCEEDED',imported_rows=?,message=NULL,finished_at=CURRENT_TIMESTAMP WHERE id=?",
      [catalog.stations.length, runId],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    await pool.execute(
      "UPDATE fms_energy_source_sync_runs SET status='FAILED',message=?,finished_at=CURRENT_TIMESTAMP WHERE id=?",
      [String(error).slice(0, 480), runId],
    );
    throw error;
  } finally {
    connection.release();
  }

  return {
    status: "UPDATED",
    stations: catalog.stations.length,
    changed: changed.length,
    totalRows: catalog.totalRows,
    expectedRows: catalog.expectedRows,
    duplicates: catalog.duplicates,
    conflicts: catalog.conflicts,
    sourceHash: catalog.sourceHash,
    bytes: catalog.bytes,
  };
}

async function fetchPrecipitationChunk(from: string, toExclusive: string) {
  const url = new URL(IDEAM_PRECIPITATION_SOURCE_URL);
  url.searchParams.set(
    "$where",
    `fechaobservacion >= '${from}T00:00:00' AND fechaobservacion < '${toExclusive}T00:00:00'`,
  );
  url.searchParams.set(
    "$select",
    "codigoestacion,codigosensor,unidadmedida,descripcionsensor,date_trunc_ymd(fechaobservacion) as dia,sum(valorobservado) as total,avg(valorobservado) as prom,min(valorobservado) as minimo,max(valorobservado) as maximo,min(fechaobservacion) as primera,max(fechaobservacion) as ultima,count(*) as n",
  );
  url.searchParams.set("$group", "codigoestacion,codigosensor,unidadmedida,descripcionsensor,date_trunc_ymd(fechaobservacion)");
  url.searchParams.set("$order", "codigoestacion,codigosensor,dia");
  url.searchParams.set("$limit", String(PRECIPITATION_PAGE_LIMIT));
  const result = await fetchJson(url, 55000);
  if (!Array.isArray(result.data)) throw new Error("IDEAM_PRECIPITATION_RESPONSE_INVALID");
  if (result.data.length >= PRECIPITATION_PAGE_LIMIT) throw new Error("IDEAM_PRECIPITATION_CHUNK_TOO_LARGE");
  return { rows: result.data as Record<string, unknown>[], bytes: result.bytes };
}

function resolveRetentionDays(value?: number) {
  const envValue = process.env.IDEAM_RETENTION_DAYS ? Number(process.env.IDEAM_RETENTION_DAYS) : NaN;
  const chosen = value ?? (Number.isFinite(envValue) ? envValue : DEFAULT_RETENTION_DAYS);
  return Number.isFinite(chosen) && chosen > 0 ? Math.floor(chosen) : 0;
}

export type IdeamPrecipitationOptions = {
  poolOverride?: any;
  from?: string;
  to?: string;
  windowDays?: number;
  chunkDays?: number;
  retentionDays?: number;
};

export async function syncIdeamPrecipitation(options: IdeamPrecipitationOptions = {}) {
  const pool = options.poolOverride || (await import("@/src/lib/db")).getPool();
  const to = options.to || ideamBogotaToday();
  const windowDays = Math.min(1095, Math.max(1, Math.floor(options.windowDays || PRECIPITATION_WINDOW_DAYS)));
  const from = options.from || addDays(to, -(windowDays - 1));
  const { from: rangeFrom, to: rangeTo } = normalizeDateRange(from, to);
  const chunkDays = Math.min(31, Math.max(1, Math.floor(options.chunkDays || PRECIPITATION_CHUNK_DAYS)));
  const retentionDays = resolveRetentionDays(options.retentionDays);

  const records = new Map<string, ObservationRecord>();
  let bytes = 0;
  let conflicts = 0;
  let chunkStart = rangeFrom;
  while (chunkStart <= rangeTo) {
    const chunkEnd = addDays(chunkStart, chunkDays - 1);
    const toExclusive = addDays(chunkEnd < rangeTo ? chunkEnd : rangeTo, 1);
    const chunk = await fetchPrecipitationChunk(chunkStart, toExclusive);
    bytes += chunk.bytes;
    for (const row of chunk.rows) {
      const record = safeObservation(row);
      if (!record) continue;
      const key = `${record.stationCode}|${record.sensorCode}|${record.observedOn}`;
      const previous = records.get(key);
      if (previous && previous.recordHash !== record.recordHash) conflicts += 1;
      records.set(key, record);
    }
    chunkStart = toExclusive;
  }

  const sorted = [...records.values()].sort(
    (a, b) =>
      a.observedOn.localeCompare(b.observedOn) ||
      a.stationCode.localeCompare(b.stationCode, "en") ||
      a.sensorCode.localeCompare(b.sensorCode, "en"),
  );
  if (!sorted.length) {
    return { status: "EMPTY", rows: 0, from: rangeFrom, to: rangeTo, sourceHash: null, bytes };
  }
  if (conflicts) throw new Error("IDEAM_PRECIPITATION_CONFLICTING_DUPLICATES");

  const sourceHash = sha256(sorted.map((record) => `${record.stationCode}|${record.sensorCode}|${record.observedOn}|${record.recordHash}`).join("\n"));
  const [existingRun]: any = await pool.execute(
    "SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? AND status='SUCCEEDED' LIMIT 1",
    [IDEAM_PRECIPITATION_SOURCE_KEY, sourceHash],
  );
  if (existingRun.length) {
    return {
      status: "UNCHANGED",
      rows: sorted.length,
      from: rangeFrom,
      to: rangeTo,
      days: new Set(sorted.map((record) => record.observedOn)).size,
      stations: new Set(sorted.map((record) => record.stationCode)).size,
      sensors: [...new Set(sorted.map((record) => record.sensorCode))].sort(),
      sourceHash,
      bytes,
    };
  }

  const startedAt = new Date();
  const sourceDate = sorted[sorted.length - 1]?.observedOn || rangeTo;
  const [runInsert]: any = await pool.execute(
    "INSERT INTO fms_energy_source_sync_runs(source_key,source_url,source_date,source_sha256,file_size_bytes,imported_rows,status) VALUES(?,?,?,?,?,?,'RUNNING') ON DUPLICATE KEY UPDATE source_url=VALUES(source_url),source_date=VALUES(source_date),file_size_bytes=VALUES(file_size_bytes),imported_rows=VALUES(imported_rows),status='RUNNING',message=NULL,started_at=CURRENT_TIMESTAMP,finished_at=NULL",
    [IDEAM_PRECIPITATION_SOURCE_KEY, IDEAM_PRECIPITATION_SOURCE_URL, sourceDate, sourceHash, bytes, sorted.length],
  );
  const [runRows]: any = await pool.execute(
    "SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? LIMIT 1",
    [IDEAM_PRECIPITATION_SOURCE_KEY, sourceHash],
  );
  const runId = runRows[0]?.id || runInsert.insertId;
  const retentionCutoff = retentionDays > 0 ? addDays(rangeTo, -retentionDays) : null;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (let offset = 0; offset < sorted.length; offset += 200) {
      const batch = sorted.slice(offset, offset + 200);
      const observationPlaceholders = batch.map(() => "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").join(",");
      const observationValues = batch.flatMap((record) => [
        record.metricId,
        record.stationCode,
        record.sensorCode,
        record.observedOn,
        record.unit,
        record.sensorDescription,
        record.aggregateValue,
        record.meanValue,
        record.minimumValue,
        record.maximumValue,
        record.sampleCount,
        record.firstSampleAt,
        record.lastSampleAt,
        IDEAM_PRECIPITATION_SOURCE_URL,
        record.recordHash,
        startedAt,
      ]);
      await connection.query(
        `INSERT INTO fms_energy_ideam_observations(metric_id,station_code,sensor_code,observed_on,unit,sensor_description,aggregate_value,mean_value,minimum_value,maximum_value,sample_count,first_sample_at,last_sample_at,source_url,record_sha256,captured_at) VALUES ${observationPlaceholders} ON DUPLICATE KEY UPDATE unit=VALUES(unit),sensor_description=VALUES(sensor_description),aggregate_value=VALUES(aggregate_value),mean_value=VALUES(mean_value),minimum_value=VALUES(minimum_value),maximum_value=VALUES(maximum_value),sample_count=VALUES(sample_count),first_sample_at=VALUES(first_sample_at),last_sample_at=VALUES(last_sample_at),source_url=VALUES(source_url),record_sha256=VALUES(record_sha256),captured_at=VALUES(captured_at)`,
        observationValues,
      );
      const snapshotPlaceholders = batch.map(() => "(?,?,?,?,?,?,?,?)").join(",");
      const snapshotValues = batch.flatMap((record) => [
        record.metricId,
        record.stationCode,
        record.sensorCode,
        record.observedOn,
        record.recordHash,
        JSON.stringify(observationPayload(record)),
        IDEAM_PRECIPITATION_SOURCE_URL,
        startedAt,
      ]);
      await connection.query(
        `INSERT IGNORE INTO fms_energy_ideam_observation_snapshots(metric_id,station_code,sensor_code,observed_on,record_sha256,safe_payload,source_url,captured_at) VALUES ${snapshotPlaceholders}`,
        snapshotValues,
      );
    }
    if (retentionCutoff) {
      await connection.execute(
        "DELETE FROM fms_energy_ideam_observations WHERE metric_id=? AND observed_on < ?",
        [IDEAM_PRECIPITATION_METRIC_ID, retentionCutoff],
      );
      await connection.execute(
        "DELETE FROM fms_energy_ideam_observation_snapshots WHERE metric_id=? AND observed_on < ?",
        [IDEAM_PRECIPITATION_METRIC_ID, retentionCutoff],
      );
    }
    await connection.execute(
      "UPDATE fms_energy_source_sync_runs SET status='SUCCEEDED',imported_rows=?,message=NULL,finished_at=CURRENT_TIMESTAMP WHERE id=?",
      [sorted.length, runId],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    await pool.execute(
      "UPDATE fms_energy_source_sync_runs SET status='FAILED',message=?,finished_at=CURRENT_TIMESTAMP WHERE id=?",
      [String(error).slice(0, 480), runId],
    );
    throw error;
  } finally {
    connection.release();
  }

  return {
    status: "UPDATED",
    rows: sorted.length,
    from: rangeFrom,
    to: rangeTo,
    days: new Set(sorted.map((record) => record.observedOn)).size,
    stations: new Set(sorted.map((record) => record.stationCode)).size,
    sensors: [...new Set(sorted.map((record) => record.sensorCode))].sort(),
    sourceHash,
    bytes,
    retentionCutoff,
  };
}
