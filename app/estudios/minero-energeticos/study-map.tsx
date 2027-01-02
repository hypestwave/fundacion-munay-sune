"use client";
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { AnmMapLayers } from "./anm-map-layer";

export type StudyPoint = {id:number;name:string;latitude:number|string|null;longitude:number|string|null;locationPrecision?:"PROJECT"|"MUNICIPALITY"|null};
export default function StudyMap({points,showTitles,showRequests,onMiningStatus}:{points:StudyPoint[];showTitles:boolean;showRequests:boolean;onMiningStatus:(value:string)=>void}) {
  return <MapContainer center={[4.6,-73.8]} zoom={5} style={{height:360,width:"100%",borderRadius:12}}>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'/>
    <AnmMapLayers showTitles={showTitles} showRequests={showRequests} onStatus={onMiningStatus}/>
    {points.filter(p=>p.latitude!=null&&p.longitude!=null).map(p=><CircleMarker key={p.id} center={[Number(p.latitude),Number(p.longitude)]} radius={8} pathOptions={{color:"#fff",weight:2,fillColor:p.locationPrecision==="MUNICIPALITY"?"#397a68":"#25644e",fillOpacity:.95}}><Tooltip>{p.name}<br/>{p.locationPrecision==="MUNICIPALITY"?"Cabecera municipal de referencia":"Coordenada del proyecto"}</Tooltip></CircleMarker>)}
  </MapContainer>;
}
