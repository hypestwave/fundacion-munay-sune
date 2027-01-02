"use client";
import { useEffect, useState } from "react";
import styles from "./atlas.module.css";
import type { IdeamStationPoint } from "./ideam-map-layer";

type SeriesPoint = {
  date: string;
  missing: boolean;
  totalMm: number | null;
  sampleCount: number;
};

type SensorSeries = {
  sensorCode: string;
  unit: string | null;
  sensorDescription: string | null;
  observedDays: number;
  missingDays: number;
  totalSamples: number;
  sumDailyMm: number | null;
  meanDailyMm: number | null;
  maxDailyMm: number | null;
  lastSampleAt: string | null;
  points: SeriesPoint[];
};

type SeriesResponse = {
  range: { from: string; to: string; days: number };
  unit: string;
  warnings: string[];
  series: SensorSeries[];
  sync?: {
    precipitation?: { status?: string | null; finishedAt?: string | null } | null;
  };
};

function DailyGapChart({ points, unit }: { points: SeriesPoint[]; unit: string }) {
  const values = points.map((point) => (point.missing ? null : Number(point.totalMm ?? 0)));
  const max = Math.max(1, ...values.filter((value): value is number => value != null));
  const width = 300;
  const height = 96;
  const base = 78;
  const top = 10;
  const step = width / Math.max(1, points.length);
  const barWidth = Math.max(1, Math.min(18, step * 0.68));
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Precipitación diaria en ${unit}`}
      style={{ width: "100%", height: 110, overflow: "visible" }}
    >
      <line x1="0" y1={base} x2={width} y2={base} stroke="currentColor" opacity=".25" />
      {points.map((point, index) => {
        const x = index * step + (step - barWidth) / 2;
        if (point.missing) {
          return (
            <rect key={point.date} x={x} y={base - 1.5} width={barWidth} height={1.5} fill="currentColor" opacity=".28">
              <title>{`${point.date}: sin dato`}</title>
            </rect>
          );
        }
        const value = Number(point.totalMm ?? 0);
        const barHeight = value > 0 ? Math.max(2, (value / max) * (base - top)) : 1.5;
        return (
          <rect
            key={point.date}
            x={x}
            y={base - barHeight}
            width={barWidth}
            height={barHeight}
            rx={Math.min(1.5, barWidth / 2)}
            fill="#3f8fc4"
            opacity={value > 0 ? 0.95 : 0.6}
          >
            <title>{`${point.date}: ${value} ${unit} · ${point.sampleCount} lecturas`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

function rangeText(from: string, to: string) {
  return from === to ? from : `${from} → ${to}`;
}

export function IdeamStationDetail({ station }: { station: IdeamStationPoint }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<SeriesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/estudios/energia/hidrologia/series?estacion=${encodeURIComponent(station.stationCode)}&dias=${days}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "No se pudo consultar la serie IDEAM.");
        return body as SeriesResponse;
      })
      .then((body) => {
        if (controller.signal.aborted) return;
        setData(body);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setData(null);
        setError(reason instanceof Error ? reason.message : "No se pudo consultar la serie IDEAM.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [station.stationCode, days]);

  const row = (label: string, value: string | number | null | undefined) => {
    if (value == null || String(value).trim() === "") return null;
    return (
      <div className={styles.detailRow} key={label}>
        <span>{label}</span>
        <b>{value}</b>
      </div>
    );
  };

  return (
    <>
      <h2 style={{ fontSize: 16, margin: "4px 0 2px" }}>{station.stationName || "Estación IDEAM " + station.stationCode}</h2>
      <p style={{ marginTop: 0 }}>
        {[station.category, station.technology].filter(Boolean).join(" · ") || "Categoría sin dato"}
      </p>
      {row("Código", station.stationCode)}
      {row("Estado", station.status)}
      {row("Departamento", station.department)}
      {row("Municipio", station.municipality)}
      {row("Altitud", station.altitudeM == null ? null : `${station.altitudeM.toLocaleString("es-CO")} m`)}
      {row("Cuenca", station.hydrologicalArea)}
      {row("Zona hidrográfica", station.hydrologicalZone)}
      {row("Subzona", station.hydrologicalSubzone)}
      {row("Corriente", station.streamName)}
      {row("Entidad", station.managingEntity)}
      {row("Instalada", station.installedOn)}
      {row("Suspendida", station.suspendedOn)}

      <div style={{ display: "flex", gap: 6, margin: "12px 0 4px" }} role="group" aria-label="Rango de días">
        {[7, 30, 90].map((option) => (
          <button
            key={option}
            onClick={() => setDays(option)}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              borderRadius: 6,
              border: `1px solid ${days === option ? "#3f8fc4" : "var(--border)"}`,
              background: "transparent",
              color: "var(--text)",
              cursor: "pointer",
            }}
          >
            {option} días
          </button>
        ))}
      </div>

      {loading && <p>Cargando serie IDEAM…</p>}
      {error && <p role="alert">{error}</p>}
      {data && !loading && (
        <>
          <p>
            Rango consultado: {rangeText(data.range.from, data.range.to)} ({data.range.days} días). Precipitación diaria
            agregada en {data.unit}.
          </p>
          {data.series.length ? (
            data.series.map((sensor) => {
              const unit = sensor.unit || data.unit || "mm";
              const totalDays = sensor.observedDays + sensor.missingDays;
              return (
                <div key={sensor.sensorCode}>
                  <h3>
                    Sensor {sensor.sensorCode} · {sensor.sensorDescription || "Precipitación"} ({unit})
                  </h3>
                  <DailyGapChart points={sensor.points} unit={unit} />
                  <p style={{ fontSize: 11, margin: "2px 0 0" }}>
                    Barras: total diario en {unit}. Las marcas en la base son días sin dato; los huecos no se rellenan ni
                    se interpolan.
                  </p>
                  <p>
                    Días con dato: {sensor.observedDays} de {totalDays} · {sensor.totalSamples.toLocaleString("es-CO")}{" "}
                    lecturas · máximo diario {sensor.maxDailyMm == null ? "sin dato" : `${sensor.maxDailyMm.toLocaleString("es-CO")} ${unit}`}
                    {sensor.lastSampleAt ? ` · última lectura ${sensor.lastSampleAt}` : ""}
                  </p>
                </div>
              );
            })
          ) : (
            <p>Sin observaciones sincronizadas para esta estación en el rango solicitado.</p>
          )}
          {data.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          <p>
            Fuente:{" "}
            <a href="https://www.datos.gov.co/d/s54a-sgyg" target="_blank" rel="noreferrer">
              IDEAM · Precipitación cada 10 minutos
            </a>{" "}
            ·{" "}
            <a href="https://www.datos.gov.co/d/hp9r-jxuu" target="_blank" rel="noreferrer">
              Catálogo Nacional de Estaciones
            </a>{" "}
            · Licencia CC BY-SA 4.0 · IDEAM / Datos Abiertos Colombia.
          </p>
          {data.sync?.precipitation?.finishedAt && (
            <p>
              Última sincronización de precipitación: {data.sync.precipitation.finishedAt}
              {data.sync.precipitation.status ? ` (${data.sync.precipitation.status})` : ""}.
            </p>
          )}
        </>
      )}
    </>
  );
}
