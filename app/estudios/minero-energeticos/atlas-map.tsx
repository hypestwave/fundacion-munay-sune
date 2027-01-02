"use client";
import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Tooltip, Polyline, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { AtlasPlant } from "@/src/lib/energy-atlas";
import type { DcLineFlow } from "@/src/lib/dc-flow";
import { plantIllustration, type PlantKind } from "./atlas-icons";
import { AnmMapLayers } from "./anm-map-layer";
import { AnmSummaryLayer } from "./anm-summary-layer";
import { IdeamMapLayer, type IdeamStationPoint } from "./ideam-map-layer";
import { UpmeProjectsLayer, type UpmeProjectPoint } from "./upme-projects-layer";
import styles from "./atlas.module.css";

function View({selected,reset,zoom}:{selected:AtlasPlant|null;reset:number;zoom:number}){
  const map=useMap();
  const previousZoom=useRef(zoom);
  useEffect(()=>{if(selected?.location)map.flyTo([selected.location.lat,selected.location.lng],Math.max(map.getZoom(),7),{duration:.6})},[selected,map]);
  useEffect(()=>{if(reset)map.flyTo([4.8,-73.5],5.5,{duration:.5})},[reset,map]);
  useEffect(()=>{const delta=zoom-previousZoom.current;previousZoom.current=zoom;if(delta)map.setZoom(map.getZoom()+delta)},[zoom,map]);
  return null;
}
export default function AtlasMap({plants,hour,dark,labels,selected,onSelect,reset,zoom,lines,showFlow,showMiningTitles,showMiningRequests,onMiningStatus,showMiningSummary,onMiningSummaryStatus,showIdeamStations,onIdeamStatus,onSelectIdeamStation,showUpmeProjects,allowApproximateLocations,onUpmeStatus,onSelectUpmeProject}:{plants:AtlasPlant[];hour:number;dark:boolean;labels:boolean;selected:AtlasPlant|null;onSelect:(p:AtlasPlant)=>void;reset:number;zoom:number;lines:DcLineFlow[];showFlow:boolean;showMiningTitles:boolean;showMiningRequests:boolean;onMiningStatus:(value:string)=>void;showMiningSummary:boolean;onMiningSummaryStatus:(value:string)=>void;showIdeamStations:boolean;onIdeamStatus:(value:string)=>void;onSelectIdeamStation:(station:IdeamStationPoint)=>void;showUpmeProjects:boolean;allowApproximateLocations:boolean;onUpmeStatus:(value:string)=>void;onSelectUpmeProject:(project:UpmeProjectPoint)=>void}){
  const icons=useMemo(()=>Object.fromEntries((["agua","termica","solar","eolica","cogeneracion","otra"] as PlantKind[]).map(k=>[k,L.divIcon({className:styles.plantIcon,html:plantIllustration(k),iconSize:[43,40],iconAnchor:[21,35]})])),[]);
  const top=useMemo(()=>new Set(plants.filter(p=>p.location&&p.hours[hour]!=null).sort((a,b)=>(b.hours[hour]||0)-(a.hours[hour]||0)).slice(0,6).map(p=>p.code)),[plants,hour]);
  return <MapContainer center={[4.8,-73.5]} zoom={5.5} zoomSnap={0.1} zoomControl={false} className={styles.leaflet}>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'/>
    <View selected={selected} reset={reset} zoom={zoom}/>
    <AnmSummaryLayer showSummary={showMiningSummary} onStatus={onMiningSummaryStatus}/>
    <AnmMapLayers showTitles={showMiningTitles} showRequests={showMiningRequests} onStatus={onMiningStatus}/>
    <UpmeProjectsLayer showProjects={showUpmeProjects} allowApproximate={allowApproximateLocations} onStatus={onUpmeStatus} onSelectProject={onSelectUpmeProject}/>
    <IdeamMapLayer showStations={showIdeamStations} onStatus={onIdeamStatus} onSelectStation={onSelectIdeamStation}/>
    {lines.map(l=><Polyline key={l.id} positions={l.path} pathOptions={{color:showFlow&&Math.abs(l.mw)>=100?"#e8dfba":"#8395a4",weight:l.voltageKv>=500?3:2,opacity:.8,dashArray:l.straight?"5 5":undefined}}>
      <Tooltip><span>{l.id} · {l.voltageKv} kV{showFlow&&<><br/>~{Math.abs(l.mw).toFixed(1)} MW · Estimado<br/>{Math.abs(l.mw)>=100?(l.mw>=0?l.from+" → "+l.to:l.to+" → "+l.from):"Sin dirección fiable"}</>}</span></Tooltip>
    </Polyline>)}
    {plants.filter(p=>p.location).map(p=><Marker key={p.code} position={[p.location!.lat,p.location!.lng]} icon={icons[p.kind]} eventHandlers={{click:()=>onSelect(p)}}>
      <Tooltip permanent={labels&&top.has(p.code)} direction="right" offset={[16,-15]} className={styles.mapLabel}>
        <span>{p.name}<br/>{p.hours[hour]==null?"Sin dato":Math.round(p.hours[hour]!).toLocaleString("es-CO")+" MW"}</span>
      </Tooltip>
    </Marker>)}
  </MapContainer>;
}
