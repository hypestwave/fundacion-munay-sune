"use client";
import { useEffect, useMemo } from "react";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import type { GeoJsonObject } from "geojson";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet/dist/leaflet.css";

export type DrawGeometry = { type: "Polygon" | "MultiPolygon"; coordinates: any };
export type PublicGeometry = { id: number; label: string; geojson: DrawGeometry; precisionNote: string; geometryType?: string; sourceUrl?: string | null; visibility?: "INTERNAL" | "PUBLIC"; community?: string | null };
export type PointLocation = { latitude: number; longitude: number; precisionLevel?: string };

const fallback: L.LatLngExpression = [4.6, -73.8];

function Frame({ locations, areas }: { locations: PointLocation[]; areas: PublicGeometry[] }) {
  const map = useMap();
  const bounds = useMemo(() => {
    const points = locations.map((point) => [Number(point.latitude), Number(point.longitude)] as [number, number]);
    const all = areas.flatMap((area) => {
      const layer = L.geoJSON(area.geojson as any);
      return layer.getBounds().isValid() ? [layer.getBounds().getNorthWest(), layer.getBounds().getSouthEast()] : [];
    }).map((point) => [point.lat, point.lng] as [number, number]);
    return [...points, ...all];
  }, [locations, areas]);
  useEffect(() => {
    if (bounds.length) map.fitBounds(L.latLngBounds(bounds).pad(.12), { maxZoom: 13, animate: false });
  }, [map, bounds]);
  return null;
}

function DrawControl({ onDraw }: { onDraw: (geometry: DrawGeometry) => void }) {
  const map = useMap();
  useEffect(() => {
    const featureGroup = new L.FeatureGroup();
    map.addLayer(featureGroup);
    const control = new L.Control.Draw({
      position: "topleft",
      draw: { polygon: { allowIntersection: false, showArea: true }, rectangle: {}, polyline: false, circle: false, circlemarker: false, marker: false },
      edit: { featureGroup, edit: false, remove: true },
    });
    map.addControl(control);
    const created = (event: any) => {
      featureGroup.clearLayers();
      featureGroup.addLayer(event.layer);
      const feature = event.layer.toGeoJSON();
      if (feature?.geometry && ["Polygon", "MultiPolygon"].includes(feature.geometry.type)) onDraw(feature.geometry as DrawGeometry);
    };
    map.on(L.Draw.Event.CREATED, created);
    map.on(L.Draw.Event.DELETED, () => onDraw({ type: "Polygon", coordinates: [] }));
    return () => { map.off(L.Draw.Event.CREATED, created); map.removeControl(control); map.removeLayer(featureGroup); };
  }, [map, onDraw]);
  return null;
}

export function GeometryMap({ locations, areas, onDraw }: { locations: PointLocation[]; areas: PublicGeometry[]; onDraw?: (geometry: DrawGeometry) => void }) {
  const center = locations.length ? [Number(locations[0].latitude), Number(locations[0].longitude)] as L.LatLngExpression : fallback;
  return <MapContainer center={center} zoom={locations.length ? 9 : 5} scrollWheelZoom className="map-surface" preferCanvas>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <Frame locations={locations} areas={areas}/>
    {areas.map((area) => <GeoJSON key={area.id} data={area.geojson as unknown as GeoJsonObject} style={{ color: "#285f4d", weight: 3, fillColor: "#78977e", fillOpacity: .2 }}/>) }
    {onDraw && <DrawControl onDraw={onDraw}/>}
  </MapContainer>;
}
