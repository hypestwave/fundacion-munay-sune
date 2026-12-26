"use client";
import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import { Box, IconButton, Tooltip } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import RemoveRounded from "@mui/icons-material/RemoveRounded";
import CenterFocusStrongRounded from "@mui/icons-material/CenterFocusStrongRounded";
import "leaflet/dist/leaflet.css";

export type MapPoint = {
  id: string;
  poaId: number;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  precisionLevel: string;
  label?: string | null;
  source?: string | null;
  department?: string | null;
  municipality?: string | null;
  community?: string | null;
};

const renderer = L.canvas({ padding: 0.5 });
const initialView: L.LatLngExpression = [4.6, -73.8];

function boundsFor(points: MapPoint[]) {
  return points.length ? L.latLngBounds(points.map((point) => [point.latitude, point.longitude] as [number, number])) : null;
}

function FitInitialPoints({ points }: { points: MapPoint[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !points.length) return;
    const bounds = boundsFor(points);
    if (!bounds) return;
    fitted.current = true;
    map.fitBounds(bounds.pad(0.08), { maxZoom: 9, animate: false });
  }, [map, points]);
  return null;
}

function MapControls({ points }: { points: MapPoint[] }) {
  const map = useMap();
  const fit = () => {
    const bounds = boundsFor(points);
    if (bounds) map.fitBounds(bounds.pad(0.08), { maxZoom: 9 });
    else map.setView(initialView, 5);
  };
  return <Box className="munay-map-controls" onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
    <Tooltip title="Acercar" placement="left"><IconButton aria-label="Acercar mapa" onClick={() => map.zoomIn()}><AddRounded /></IconButton></Tooltip>
    <Tooltip title="Alejar" placement="left"><IconButton aria-label="Alejar mapa" onClick={() => map.zoomOut()}><RemoveRounded /></IconButton></Tooltip>
    <Tooltip title="Ver todos los puntos" placement="left"><IconButton aria-label="Reencuadrar todos los puntos" onClick={fit}><CenterFocusStrongRounded /></IconButton></Tooltip>
  </Box>;
}

export function MapView({ points, onSelect }: { points: MapPoint[]; onSelect: (point: MapPoint) => void }) {
  return <MapContainer center={initialView} zoom={5} zoomControl={false} scrollWheelZoom className="map-surface" preferCanvas>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Municipio: <a href="https://www.datos.gov.co/d/gdxc-w37w">DIVIPOLA/DANE</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <FitInitialPoints points={points} />
    <MapControls points={points} />
    {points.map((point) => {
      const isMunicipality = point.precisionLevel === "MUNICIPALITY";
      return <CircleMarker
        key={point.id}
        center={[point.latitude, point.longitude]}
        radius={isMunicipality ? 5 : 6}
        renderer={renderer}
        pathOptions={{
          color: "#fff",
          weight: 1.5,
          fillColor: isMunicipality ? "#397a68" : "#ba603e",
          fillOpacity: 0.95,
        }}
        eventHandlers={{ click: () => onSelect(point) }}
      />;
    })}
  </MapContainer>;
}
