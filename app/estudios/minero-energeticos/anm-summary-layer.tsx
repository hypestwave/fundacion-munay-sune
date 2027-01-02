"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";

export type AnmSummaryPoint = {
  department: string;
  municipality?: string;
  latitude: number;
  longitude: number;
  titles: number;
  requests: number;
  total: number;
  municipalityCount?: number;
};

type SummaryResponse = {
  points: AnmSummaryPoint[];
  departmentPoints: AnmSummaryPoint[];
};

function radiusFor(total: number, department = false) {
  const base = department ? 5 : 3.5;
  const scale = department ? 0.95 : 0.62;
  const max = department ? 24 : 13;
  return Math.max(base, Math.min(max, base + Math.sqrt(total) * scale));
}

function SummaryPopup({ point, department }: { point: AnmSummaryPoint; department: boolean }) {
  return (
    <div style={{ minWidth: 220 }}>
      <strong>
        {department ? `Departamento de ${point.department}` : `${point.municipality}, ${point.department}`}
      </strong>
      <div style={{ marginTop: 6 }}>
        {point.titles.toLocaleString("es-CO")} títulos · {point.requests.toLocaleString("es-CO")} solicitudes
      </div>
      {department && point.municipalityCount != null && (
        <div>{point.municipalityCount.toLocaleString("es-CO")} municipios con registros</div>
      )}
      <p style={{ fontSize: 12, lineHeight: 1.4, margin: "8px 0 0" }}>
        {department
          ? "Agregado departamental para lectura nacional. Acerca el mapa para ver burbujas municipales."
          : "Agregado municipal de referencia. Un expediente con varios municipios puede contarse en más de una burbuja; no es la ubicación exacta de cada título."}
      </p>
      <p style={{ fontSize: 12, margin: "6px 0 0" }}>
        Activa «Títulos/Solicitudes por ventana» y acerca a zoom 6,5+ para ver los polígonos catastrales ANM.
      </p>
    </div>
  );
}

export function AnmSummaryLayer({
  showSummary,
  onStatus,
}: {
  showSummary: boolean;
  onStatus: (value: string) => void;
}) {
  const map = useMap();
  const [data, setData] = useState<SummaryResponse>({ points: [], departmentPoints: [] });
  const [view, setView] = useState({ zoom: map.getZoom(), bbox: "" });
  const controller = useRef<AbortController | null>(null);

  const updateView = useCallback(() => {
    const bounds = map.getBounds();
    setView({
      zoom: map.getZoom(),
      bbox: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
        .map((value) => value.toFixed(5))
        .join(","),
    });
  }, [map]);
  useMapEvents({ moveend: updateView, zoomend: updateView });
  useEffect(() => {
    updateView();
  }, [updateView]);

  useEffect(() => {
    if (!showSummary) {
      controller.current?.abort();
      setData({ points: [], departmentPoints: [] });
      onStatus("");
      return;
    }
    controller.current?.abort();
    const requestController = new AbortController();
    controller.current = requestController;
    onStatus("Calculando agregado territorial del catastro ANM…");
    fetch("/api/estudios/energia/mineria/resumen-municipal", { signal: requestController.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "No se pudo cargar el resumen minero.");
        return body as SummaryResponse;
      })
      .then((body) => {
        if (requestController.signal.aborted) return;
        setData({
          points: (Array.isArray(body.points) ? body.points : []).filter(
            (point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude),
          ),
          departmentPoints: (Array.isArray(body.departmentPoints) ? body.departmentPoints : []).filter(
            (point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude),
          ),
        });
        onStatus(
          `${body.departmentPoints?.length || 0} departamentos y ${body.points?.length || 0} municipios ANM agregados · burbujas de referencia, no polígonos.`,
        );
      })
      .catch((error) => {
        if (requestController.signal.aborted) return;
        setData({ points: [], departmentPoints: [] });
        onStatus(error instanceof Error ? error.message : "No se pudo cargar el resumen minero.");
      });
    return () => requestController.abort();
  }, [showSummary, onStatus]);

  if (!showSummary) return null;

  const departmentView = view.zoom < 7;
  const visibleMunicipalities = departmentView
    ? []
    : data.points
        .filter((point) => {
          if (!view.bbox) return true;
          const [west, south, east, north] = view.bbox.split(",").map(Number);
          return point.longitude >= west && point.longitude <= east && point.latitude >= south && point.latitude <= north;
        })
        .slice(0, 420);

  return (
    <>
      {(departmentView ? data.departmentPoints : visibleMunicipalities).map((point) => {
        const department = departmentView;
        const key = department ? `anm-dept-${point.department}` : `anm-muni-${point.department}-${point.municipality}`;
        return (
          <CircleMarker
            key={key}
            center={[point.latitude, point.longitude]}
            radius={radiusFor(point.total, department)}
            pathOptions={{
              color: department ? "#f0d48a" : "#2a1c08",
              weight: department ? 1.2 : 0.8,
              fillColor: "#c08a3e",
              fillOpacity: department ? 0.42 : 0.3,
            }}
          >
            <Popup>
              <SummaryPopup point={point} department={department} />
            </Popup>
          </CircleMarker>
        );
      })}
    </>
  );
}
