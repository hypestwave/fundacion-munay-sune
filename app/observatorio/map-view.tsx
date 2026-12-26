"use client";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
export type MapPoint={id:number;code:string;name:string;latitude:number;longitude:number;precisionLevel:string;label?:string|null};
const icon=L.divIcon({className:"munay-marker",html:'<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#c87550;box-shadow:0 1px 7px #172b24aa"></span>',iconSize:[18,18],iconAnchor:[9,9]});
export function MapView({points}:{points:MapPoint[]}){return <MapContainer center={[4.57,-74.3]} zoom={5} scrollWheelZoom className="map-surface"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{points.map(p=><Marker key={p.id} position={[p.latitude,p.longitude]} icon={icon}><Popup><b>{p.code}</b><br/>{p.label||p.name}<br/><small>Precisión: {p.precisionLevel}</small></Popup></Marker>)}</MapContainer>}
