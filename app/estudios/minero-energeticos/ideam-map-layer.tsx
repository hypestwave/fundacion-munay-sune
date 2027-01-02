"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleMarker, Tooltip, useMap, useMapEvents } from "react-leaflet";

export type IdeamStationPoint = {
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
};

const LIMIT = 600;
const MIN_ZOOM = 6.5;

function stationColor(status: string | null) {
  const normalized = (status || "").toLowerCase();
  if (normalized.includes("suspend")) return "#8a8f98";
  if (normalized.includes("mantenimiento")) return "#c9973a";
  if (normalized.includes("activ")) return "#3f8fc4";
  return "#7c9bb5";
}

export function IdeamMapLayer({
  showStations,
  onStatus,
  onSelectStation,
}: {
  showStations: boolean;
  onStatus: (value: string) => void;
  onSelectStation: (station: IdeamStationPoint) => void;
}) {
  const map = useMap();
  const [view, setView] = useState({ bbox: "", zoom: 5 });
  const [stations, setStations] = useState<IdeamStationPoint[]>([]);
  const controller = useRef<AbortController | null>(null);
  const updateView = useCallback(() => {
    const bounds = map.getBounds();
    setView({
      bbox: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].map((n) => n.toFixed(5)).join(","),
      zoom: map.getZoom(),
    });
  }, [map]);
  useMapEvents({ moveend: updateView, zoomend: updateView });
  useEffect(() => {
    updateView();
  }, [updateView]);

  useEffect(() => {
    if (!showStations) {
      setStations([]);
      onStatus("");
      return;
    }
    if (!view.bbox) return;
    if (view.zoom < MIN_ZOOM) {
      setStations([]);
      onStatus("Acerca el mapa (zoom 6,5 o más) para consultar las estaciones IDEAM.");
      return;
    }
    controller.current?.abort();
    const requestController = new AbortController();
    controller.current = requestController;
    onStatus("Consultando estaciones IDEAM de la ventana…");
    fetch(`/api/estudios/energia/hidrologia/estaciones?bbox=${view.bbox}&limit=${LIMIT}`, {
      signal: requestController.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo cargar la capa IDEAM.");
        return data;
      })
      .then((data) => {
        if (requestController.signal.aborted) return;
        const rows = (Array.isArray(data.stations) ? data.stations : []).filter(
          (station: IdeamStationPoint) => station.latitude != null && station.longitude != null,
        ) as IdeamStationPoint[];
        setStations(rows);
        if (data.totals?.stations === 0) {
          onStatus("Catálogo IDEAM aún sin sincronizar. Ejecuta la carga inicial de estaciones.");
        } else if (data.totals?.truncated) {
          onStatus(`Mostrando las primeras ${LIMIT} estaciones de la ventana; acerca más el mapa para precisar. Observación puntual, sin interpolación.`);
        } else {
          onStatus(`${rows.length.toLocaleString("es-CO")} estaciones IDEAM en esta ventana · observación puntual, sin interpolación.`);
        }
      })
      .catch((error) => {
        if (!requestController.signal.aborted) {
          setStations([]);
          onStatus(error instanceof Error ? error.message : "No se pudo cargar la capa IDEAM.");
        }
      });
    return () => requestController.abort();
  }, [showStations, view.bbox, view.zoom, onStatus]);

  if (!showStations) return null;
  return (
    <>
      {stations.map((station) => (
        <CircleMarker
          key={"ideam-" + station.stationCode}
          center={[Number(station.latitude), Number(station.longitude)]}
          radius={5}
          pathOptions={{
            color: "#fff",
            weight: 1.5,
            fillColor: stationColor(station.status),
            fillOpacity: 0.9,
          }}
          eventHandlers={{ click: () => onSelectStation(station) }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <span>
              <strong>{station.stationName || "Estación IDEAM " + station.stationCode}</strong>
              <br />
              {station.stationCode}
              {station.category ? " · " + station.category : ""}
              <br />
              {[station.department, station.municipality].filter(Boolean).join(" · ") || "Sin municipio reportado"}
              <br />
              Estado: {station.status || "Sin dato"}
              {station.hydrologicalZone ? " · Zona: " + station.hydrologicalZone : ""}
              <br />
              <em>Observación puntual · no interpolada</em>
            </span>
          </Tooltip>
        </CircleMarker>
      ))}
    </>
  );
}
