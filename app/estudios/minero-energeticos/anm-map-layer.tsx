"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Layer } from "leaflet";
import { GeoJSON, useMap, useMapEvents } from "react-leaflet";

type MiningCollection={type:"FeatureCollection";features:any[];truncated?:boolean};

export function AnmMapLayers({showTitles,showRequests,onStatus}:{showTitles:boolean;showRequests:boolean;onStatus:(value:string)=>void}) {
  const map=useMap();
  const [view,setView]=useState({bbox:"",zoom:5});
  const [titles,setTitles]=useState<MiningCollection|null>(null);
  const [requests,setRequests]=useState<MiningCollection|null>(null);
  const controller=useRef<AbortController|null>(null);
  const updateView=useCallback(()=>{const b=map.getBounds();setView({bbox:[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].map(n=>n.toFixed(5)).join(","),zoom:map.getZoom()});},[map]);
  useMapEvents({moveend:updateView,zoomend:updateView});
  useEffect(()=>{updateView();},[updateView]);

  useEffect(()=>{
    if(!showTitles&&!showRequests){setTitles(null);setRequests(null);onStatus("");return;}
    if(!view.bbox)return;
    if(view.zoom<6.5){setTitles(null);setRequests(null);onStatus("Acerca el mapa para consultar las geometrías ANM.");return;}
    controller.current?.abort();
    const requestController=new AbortController();controller.current=requestController;
    const load=async(layer:string):Promise<MiningCollection>=>{
      const response=await fetch("/api/estudios/energia/mineria?layer="+layer+"&zoom="+view.zoom+"&bbox="+view.bbox,{signal:requestController.signal});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"ANM no disponible.");
      return data;
    };
    Promise.all([
      showTitles?load("titulos"):Promise.resolve({type:"FeatureCollection",features:[]} as MiningCollection),
      showRequests?load("solicitudes"):Promise.resolve({type:"FeatureCollection",features:[]} as MiningCollection),
    ]).then(([titleData,requestData])=>{
      if(requestController.signal.aborted)return;
      setTitles(titleData);setRequests(requestData);
      const count=titleData.features.length+requestData.features.length;
      onStatus((titleData.truncated||requestData.truncated?"Más de ":"")+count.toLocaleString("es-CO")+" geometrías ANM visibles en esta ventana");
    }).catch(error=>{if(!requestController.signal.aborted)onStatus(error instanceof Error?error.message:"No se pudo cargar la capa ANM.");});
    return()=>requestController.abort();
  },[showTitles,showRequests,view.bbox,view.zoom,onStatus]);

  const bindTooltip=(feature:any,layer:Layer)=>{
    const p=feature?.properties||{},node=document.createElement("div");
    const title=document.createElement("strong");title.textContent=p.CODIGO_EXPEDIENTE?"Expediente "+p.CODIGO_EXPEDIENTE:"Registro ANM";node.appendChild(title);
    const add=(label:string,value:unknown)=>{if(value==null||String(value).trim()==="")return;const row=document.createElement("div");row.textContent=label+": "+String(value);node.appendChild(row);};
    add("Estado",p.ESTADO);add("Etapa",p.ETAPA);add("Modalidad",p.MODALIDAD);
    add("Área",p.AREA_HA==null?null:Number(p.AREA_HA).toLocaleString("es-CO")+" ha");
    add("Minerales",p.MINERALES);add("Municipios",p.MUNICIPIOS);
    layer.bindTooltip(node,{sticky:true});
  };
  return <>
    {titles?.features.length? <GeoJSON key={"anm-titles-"+view.bbox} data={titles as any} style={{color:"#92713a",weight:1,fillColor:"#c4a76a",fillOpacity:.2}} onEachFeature={bindTooltip}/>:null}
    {requests?.features.length? <GeoJSON key={"anm-requests-"+view.bbox} data={requests as any} style={{color:"#ab6447",weight:1.2,dashArray:"5 3",fillColor:"#d88b63",fillOpacity:.14}} onEachFeature={bindTooltip}/>:null}
  </>;
}
