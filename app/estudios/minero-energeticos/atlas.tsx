"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import SearchRounded from "@mui/icons-material/SearchRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import PauseRounded from "@mui/icons-material/PauseRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import AddRounded from "@mui/icons-material/AddRounded";
import RemoveRounded from "@mui/icons-material/RemoveRounded";
import MyLocationRounded from "@mui/icons-material/MyLocationRounded";
import BoltRounded from "@mui/icons-material/BoltRounded";
import PublicRounded from "@mui/icons-material/PublicRounded";
import Co2Rounded from "@mui/icons-material/Co2Rounded";
import { FoundationHeader } from "../../foundation-header";
import { SourceExplorer } from "./source-explorer";
import type { AtlasDay, AtlasPlant } from "@/src/lib/energy-atlas";
import { parseDcNetwork, solveDcFlow, type DcNetwork } from "@/src/lib/dc-flow";
import { kindColors, kindLabels, plantIllustration, type PlantKind } from "./atlas-icons";
import styles from "./atlas.module.css";

const MapView=dynamic(()=>import("./atlas-map"),{ssr:false,loading:()=> <div className={styles.mapLoading}>Cargando mapa…</div>});
const kinds=Object.keys(kindLabels) as PlantKind[];
const num=(v:number|null|undefined,d=1)=>v==null?"Sin dato":v.toLocaleString("es-CO",{maximumFractionDigits:d});
const shift=(date:string,days:number)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
const dateLabel=(date:string,short=false)=>new Intl.DateTimeFormat("es-CO",short?{weekday:"short",day:"numeric",timeZone:"UTC"}:{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
const time=(h:number)=>String(h).padStart(2,"0")+":00";
function Illustration({kind,size=25}:{kind:PlantKind;size?:number}){
  return <span className={styles.illustration} style={{width:size,height:size}} dangerouslySetInnerHTML={{__html:plantIllustration(kind)}}/>;
}
function Spark({values,active,color="#c4c9ce",area=false}:{values:(number|null)[];active:number;color?:string;area?:boolean}){
  const valid=values.filter((v):v is number=>v!=null);
  const min=area?0:Math.min(...valid),max=Math.max(...valid);
  if(!valid.length)return <div className={styles.emptyChart}>Sin serie disponible</div>;
  const y=(v:number)=>76-(v-min)/(max-min||1)*65;
  const pts=values.flatMap((v,i)=>v==null?[]:[{x:8+i*284/Math.max(1,values.length-1),y:y(v),i}]);
  const path=pts.map((p,i)=>(i?"L":"M")+p.x+" "+p.y).join(" ");
  const point=pts.find(p=>p.i===active);
  return <svg viewBox="0 0 300 88" preserveAspectRatio="none" className={styles.spark} aria-label="Serie horaria">
    {area&&<path d={path+" L"+pts.at(-1)!.x+" 80 L"+pts[0].x+" 80 Z"} fill={color} opacity=".22"/>}
    <path d={path} stroke={color} strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke"/>
    {point&&<><line x1={point.x} x2={point.x} y1="4" y2="82" stroke={color} opacity=".5"/><circle cx={point.x} cy={point.y} r="3.5" fill={color}/></>}
  </svg>;
}
type Panel="search"|"layers"|"sources"|"resources"|"generation"|"price"|"reservoir"|"cuts"|"plant"|"imports"|"exports"|null;
type BuildInfo={version:string;commit:string;deploymentUrl:string;productionUrl:string};

export function EnergyAtlas(){
  const [latest,setLatest]=useState("");
  const [index,setIndex]=useState(6*24+18);
  const [days,setDays]=useState<Record<string,AtlasDay>>({});
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [dark,setDark]=useState(true);
  const [labels,setLabels]=useState(true);
  const [approx,setApprox]=useState(true);
  const [visible,setVisible]=useState<Set<PlantKind>>(new Set(kinds));
  const [panel,setPanel]=useState<Panel>(null);
  const [selected,setSelected]=useState<AtlasPlant|null>(null);
  const [search,setSearch]=useState("");
  const [reset,setReset]=useState(0);
  const [zoom,setZoom]=useState(0);
  const [chartHour,setChartHour]=useState<number|null>(null);
  const [network,setNetwork]=useState<DcNetwork|null>(null);
  const [showNetwork,setShowNetwork]=useState(true);
  const [showFlow,setShowFlow]=useState(true);
  const [showMiningTitles,setShowMiningTitles]=useState(false);
  const [showMiningRequests,setShowMiningRequests]=useState(false);
  const [miningStatus,setMiningStatus]=useState("");
  const [networkError,setNetworkError]=useState("");
  const [buildInfo,setBuildInfo]=useState<BuildInfo>({version:"1.2.4",commit:"local",deploymentUrl:"https://fundacion-munay-sune.vercel.app",productionUrl:"https://fundacion-munay-sune.vercel.app"});
  const inflight=useRef(new Set<string>());
  const latestRef=useRef("");
  useEffect(()=>{try{setDark(localStorage.getItem("energy-atlas-theme")!=="light")}catch{}},[]);
  useEffect(()=>{fetch("/api/deploy-info").then(r=>r.ok?r.json():null).then(v=>{if(v)setBuildInfo(v)}).catch(()=>{})},[]);
  useEffect(()=>{
    let active=true;setLoading(true);
    fetch("/api/estudios/energia/atlas").then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j as {latest:string;day:AtlasDay}})
      .then(j=>{if(!active)return;latestRef.current=j.latest;setLatest(j.latest);setDays({[j.day.date]:j.day});setError("")})
      .catch(e=>{if(active)setError(e.message||"No fue posible cargar los datos.")}).finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[]);
  const dayIndex=Math.floor(index/24),hour=index%24;
  const date=latest?shift(latest,dayIndex-6):"";
  const day=date?days[date]:undefined;
  const flow=useMemo(()=>{
    if(!network||network.date!==date)return {lines:[],slackAdjustmentMw:0,error:""};
    try{return {...solveDcFlow(network,hour),error:""}}catch(e){return {lines:[],slackAdjustmentMw:0,error:e instanceof Error?e.message:"No se pudo resolver la red."}}
  },[network,date,hour]);
  async function importNetwork(file?:File){
    if(!file)return;
    try{
      if(file.size>1000000)throw Error("El archivo supera 1 MB.");
      const parsed=parseDcNetwork(JSON.parse(await file.text()));
      solveDcFlow(parsed,0);
      setNetwork(parsed);setNetworkError("");
    }catch(e){setNetworkError(e instanceof Error?e.message:"Red inválida.");}
  }
  useEffect(()=>{
    if(!date||days[date]||inflight.current.has(date))return;
    inflight.current.add(date);
    fetch("/api/estudios/energia/atlas?date="+date).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j.day as AtlasDay})
      .then(d=>{setDays(old=>({...old,[d.date]:d}));setError("")}).catch(e=>{setError(e.message);setPlaying(false)})
      .finally(()=>{inflight.current.delete(date)});
  },[date,days]);
  useEffect(()=>{if(!playing||!latest)return;const timer=window.setInterval(()=>setIndex(i=>i>=167?0:i+1),900);return()=>window.clearInterval(timer)},[playing,latest]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setPanel(null);setSelected(null)}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[]);
  const totals=useMemo(()=>Array.from({length:24},(_,h)=>{
    if(!day)return null;const vals=day.plants.map(p=>p.hours[h]).filter((v):v is number=>v!=null);
    return vals.length?vals.reduce((a,b)=>a+b,0):null;
  }),[day]);
  const mix=useMemo(()=>Object.fromEntries(kinds.map(k=>[k,day?.plants.reduce((n,p)=>n+(p.kind===k?(p.hours[hour]??0):0),0)||0])) as Record<PlantKind,number>,[day,hour]);
  const total=totals[hour];
  const leader=kinds.filter(k=>k!=="otra").sort((a,b)=>mix[b]-mix[a])[0];
  const top=day?.plants.filter(p=>p.hours[hour]!=null).sort((a,b)=>(b.hours[hour]||0)-(a.hours[hour]||0))[0];
  const cutTotal=day?.cuts.length?day.cuts.reduce((n,c)=>n+c.mwh,0):null;
  const interchangeTotal=(key:"imports"|"exports")=>{const vals=day?.interchanges?.flatMap(i=>i[key]).map((v,i)=>v==null?null:v).filter((v):v is number=>v!=null)||[];return vals.length?vals.reduce((a,b)=>a+b,0):null};
  const atHour=(key:"imports"|"exports",h:number)=>{const values=day?.interchanges?.map(item=>item[key][h]).filter((v):v is number=>v!=null)||[];return values.length?values.reduce((a,b)=>a+b,0):null};
  const imports=atHour("imports",hour),exports=atHour("exports",hour);
  const linkSeries=(key:"imports"|"exports")=>Array.from({length:24},(_,h)=>atHour(key,h));
  const emission=day?.emissionFactor[hour]??null;
  const fuel=day?.fuelConsumption.reduce((a,r)=>a+(r.values[hour]||0),0)||0;
  const mapped=useMemo(()=>day?.plants.filter(p=>p.location&&visible.has(p.kind)&&(approx||!p.location.approximate))||[],[day,visible,approx]);
  const matches=useMemo(()=>{const q=search.trim().toLowerCase();return (day?.plants||[]).filter(p=>(p.name+" "+p.code).toLowerCase().includes(q)).sort((a,b)=>(b.hours[hour]??-1)-(a.hours[hour]??-1)).slice(0,60)},[day,search,hour]);
  const open=(p:Panel)=>{setPanel(old=>old===p?null:p);setChartHour(null);setPlaying(false);if(p!=="plant")setSelected(null)};
  const choose=(p:AtlasPlant)=>{setSelected(p);setPanel("plant");setPlaying(false)};
  const toggle=(k:PlantKind)=>setVisible(old=>{const next=new Set(old);if(next.has(k))next.delete(k);else next.add(k);return next});
  const toggleTheme=()=>setDark(old=>{try{localStorage.setItem("energy-atlas-theme",old?"light":"dark")}catch{}return !old});
  const generationHeadline=total!=null&&total>0?"La "+kindLabels[leader].toLowerCase()+" aportó el "+num(mix[leader]/total*100,0)+"% de la generación":"Generación sin dato para esta hora";
  const metricCards=[
    {id:"generation" as const,label:"Generación",value:total==null?"Sin dato":num(total/1000)+" GW",sub:total?kindLabels[leader]+" · "+num(mix[leader]/total*100,0)+"%":"Sin dato",values:totals},
    {id:"price" as const,label:"Precio",value:day?.price[hour]==null?"Sin dato":num(day.price[hour])+" COP/kWh",sub:"Precio de bolsa",values:day?.price||[]},
    {id:"reservoir" as const,label:"Embalses",value:day?.reservoirPct==null?"Sin dato":num(day.reservoirPct)+"%",sub:"Volumen útil diario",values:[]},
    {id:"cuts" as const,label:"Energía no atendida",value:cutTotal==null?"Sin dato":num(cutTotal)+" MWh",sub:day?.cuts.length?day.cuts.length+" eventos":"Sin dato diario",values:[]},
    {id:"imports" as const,label:"Importación",value:interchangeTotal("imports")==null?"Sin dato":num(imports)+" MW",sub:"Hora seleccionada · enlaces",values:[]},
    {id:"exports" as const,label:"Exportación",value:interchangeTotal("exports")==null?"Sin dato":num(exports)+" MW",sub:"Hora seleccionada · enlaces",values:[]}
  ];
  return <div className={styles.app} data-theme={dark?"dark":"light"}>
    <FoundationHeader section="Atlas Mineroenergético">
      <nav className={styles.tools} aria-label="Herramientas del atlas">
        <button onClick={()=>open("search")} aria-expanded={panel==="search"}><SearchRounded/> <span>Buscar</span></button>
        <button onClick={()=>open("layers")} aria-expanded={panel==="layers"}><TuneRounded/> <span>Capas</span></button>
        <button onClick={()=>open("resources")} aria-expanded={panel==="resources"} title="Fuentes energéticas" aria-label="Fuentes energéticas"><BoltRounded/> <span>Fuentes</span></button>
        <button onClick={()=>open("sources")} aria-expanded={panel==="sources"}><MenuBookRounded/> <span>Datos</span></button>
        <button className={styles.themeButton} onClick={toggleTheme} aria-label={dark?"Cambiar a tema claro":"Cambiar a tema oscuro"}>{dark?<LightModeOutlined/>:<DarkModeOutlined/>}</button>
      </nav>
    </FoundationHeader>
    <main className={styles.stage}>
      <div className={styles.mapArea}>
        <MapView plants={mapped} hour={hour} dark={dark} labels={labels} selected={selected} onSelect={choose} reset={reset} zoom={zoom} lines={showNetwork?flow.lines:[]} showFlow={showFlow} showMiningTitles={showMiningTitles} showMiningRequests={showMiningRequests} onMiningStatus={setMiningStatus}/>
      </div>
      <section className={styles.headline} aria-live="polite">
        <div className={styles.muted}>{date?dateLabel(date)+" · "+time(hour):"Consultando último corte"} · Bogotá</div>
        <h1>{day?generationHeadline:loading?"Cargando series históricas…":error||"Sin datos disponibles"}</h1>
        <div className={styles.muted}>{top?"Mayor generación registrada: "+top.name+" · "+num(top.hours[hour],0)+" MW":"Los datos publicados pueden cambiar."}{emission!=null?" · Factor de emisión "+num(emission,0)+" gCO₂e/kWh":""}</div>
      </section>
      <div className={styles.mapControls}>
        <button onClick={()=>setZoom(v=>v+1)} aria-label="Acercar"><AddRounded/></button>
        <button onClick={()=>setZoom(v=>v-1)} aria-label="Alejar"><RemoveRounded/></button>
        <button onClick={()=>{setReset(v=>v+1);setSelected(null);setPanel(null)}} aria-label="Centrar Colombia"><MyLocationRounded/></button>
      </div>
      {panel&&<aside className={styles.panel} role="dialog" aria-label="Detalle del atlas">
        <div className={styles.panelHead}><strong>{{search:"Buscar plantas",layers:"Capas del mapa",sources:"Datos y metodología",resources:"Fuentes energéticas",generation:"Generación por hora",price:"Precio de bolsa",reservoir:"Embalses y ríos",cuts:"Energía no atendida",plant:"Ficha de planta",imports:"Importaciones por enlace",exports:"Exportaciones por enlace"}[panel]}</strong>
          <button onClick={()=>{setPanel(null);setSelected(null)}} aria-label="Cerrar panel"><CloseRounded/></button></div>
        {panel==="search"&&<><input className={styles.search} autoFocus placeholder="Nombre o código de planta" value={search} onChange={e=>setSearch(e.target.value)}/>
          {matches.map(p=><button className={styles.result} key={p.code} onClick={()=>choose(p)}><Illustration kind={p.kind}/><span>{p.name}<small>{p.code} · {p.location?"Con ubicación":"Sin ubicación"}</small></span></button>)}
          {!matches.length&&<p>Sin coincidencias para este corte.</p>}</>}
        {panel==="resources"&&<SourceExplorer onMap={kind=>{setVisible(new Set([kind]));setPanel(null);setSelected(null)}}/>}
        {panel==="layers"&&<>
          <h3>Plantas por fuente</h3>
          {kinds.map(k=><label className={styles.layer} key={k}><Illustration kind={k}/><span><i style={{background:kindColors[k]}}/> {kindLabels[k]}</span><input type="checkbox" checked={visible.has(k)} onChange={()=>toggle(k)}/></label>)}
          <h3>Visualización</h3>
          <label className={styles.layer}>Etiquetas de plantas<input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/></label>
          <label className={styles.layer}>Ubicaciones aproximadas<input type="checkbox" checked={approx} onChange={e=>setApprox(e.target.checked)}/></label>
          <label className={styles.layer}>Títulos mineros vigentes · ANM<input type="checkbox" checked={showMiningTitles} onChange={e=>setShowMiningTitles(e.target.checked)}/></label>
          <label className={styles.layer}>Solicitudes mineras vigentes · ANM<input type="checkbox" checked={showMiningRequests} onChange={e=>setShowMiningRequests(e.target.checked)}/></label>
          {(showMiningTitles||showMiningRequests)&&<p>{miningStatus||"Las geometrías se consultan por ventana al acercar el mapa. La capa es catastral; no acredita actividad ni impactos."}</p>}
          <h3>Red eléctrica</h3>
          <label className={styles.layer}>Líneas documentadas<input type="checkbox" checked={showNetwork} onChange={e=>setShowNetwork(e.target.checked)}/></label>
          <label className={styles.layer}>Dirección estimada<input type="checkbox" checked={showFlow} onChange={e=>setShowFlow(e.target.checked)}/></label>
          <p>Importa una red con reactancias, generación y demanda horarias. El archivo permanece en esta sesión del navegador.</p>
          <label className={styles.fileInput}>Cargar red JSON<input type="file" accept=".json,application/json" onChange={e=>void importNetwork(e.target.files?.[0])}/></label>
          {network&&<p>{network.source} · {network.date} · {network.lines.length} líneas <button onClick={()=>setNetwork(null)}>Retirar</button></p>}
          {network&&network.date!==date&&<p>La red corresponde a otra fecha.</p>}
          {flow.error&&<p>{flow.error}</p>}{networkError&&<p role="alert">{networkError}</p>}
          {flow.lines.length>0&&<p>Balance en nodo de referencia: {num(flow.slackAdjustmentMw)} MW. Sin dirección bajo 100 MW.</p>}
          <p>El flujo DC es una estimación sin validación con mediciones. Las líneas sin trazado se dibujan rectas y discontinuas.</p>
        </>}
        {panel==="sources"&&<>
          <p>Atlas Mineroenergético de Fundación Munay Sune. Datos históricos, hora de Bogotá. Cada hora representa el intervalo que comienza en ella.</p>
          <p>La generación se expresa como potencia media horaria a partir de kWh. La demanda real procede de SIMEM. Los valores ausentes se muestran como «Sin dato».</p>
          {day&&<p>Origen del corte · Generación {day.provenance.generation} · Precio {day.provenance.price} · Demanda {day.provenance.demand} · Energía no atendida {day.provenance.cuts}.</p>}
          {day&&<p>Series técnicas de XM · factor de emisiones de la matriz en gCO₂e/kWh · consumo térmico en MBTU · intercambios horarios en kWh por enlace, convertidos a potencia media para comparación.</p>}
          {day?.interchanges?.map(e=><div className={styles.detailRow} key={e.link}><span>{e.link}<small>Importación {num(e.imports[hour])} MW · Exportación {num(e.exports[hour])} MW</small></span><PublicRounded fontSize="small"/></div>)}
          {day?.fuelConsumption.map(f=><div className={styles.detailRow} key={f.code}><span>{f.fuel}<small>{f.code} · combustible registrado</small></span><b>{num(f.values[hour])} MBTU</b></div>)}
          <p>Los puntos provienen de referencias cartográficas de OpenStreetMap. Algunos representan embalses próximos a la central y se identifican como aproximados. Las plantas sin ubicación cuentan en los totales.</p>
          <p>El volumen útil y la energía no atendida son datos diarios. Los datos pueden revisarse en origen. El precio de bolsa corresponde al mercado mayorista.</p>
          <p>El flujo DC opcional resuelve los ángulos nodales con reactancias en la base indicada. El nodo de referencia absorbe el desbalance. No modela pérdidas ni intercambios externos. La dirección se omite por debajo de 100 MW.</p>
          <p><a href="https://sinergox.xm.com.co/" target="_blank" rel="noreferrer">XM · Sinergox</a></p>
          <p><a href="https://www.simem.co/" target="_blank" rel="noreferrer">SIMEM · datos abiertos</a></p>
          <p><a href="https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer?f=pjson" target="_blank" rel="noreferrer">ANM · servicio geográfico y metadatos de capa</a></p>
          <p><a href="https://github.com/EquipoAnaliticaXM/API_XM" target="_blank" rel="noreferrer">Documentación API XM</a></p>
          <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap · atribución</a></p>
          <p><Link href="/estudios/minero-energeticos/fichas">Fichas técnicas y ambientales →</Link></p>
          {day?.warnings.length? <p>Fuentes no disponibles en este corte: {day.warnings.join(", ")}.</p>:null}
        </>}
        {panel==="plant"&&selected&&<>
          <div className={styles.plantHeading}><Illustration kind={selected.kind} size={52}/><div><h2>{selected.name}</h2><p>{kindLabels[selected.kind]} · {selected.code}</p></div></div>
          <p>Generación a las {time(hour)} <b>{num(selected.hours[hour])} MW</b></p>
          <p>Capacidad efectiva neta <b>{num(selected.capacityMw)} MW</b></p>
          <Spark values={selected.hours} active={hour} color={kindColors[selected.kind]} area/>
          <p>{selected.location?(selected.location.approximate?"Ubicación aproximada · ":"Referencia cartográfica · ")+selected.location.label:"Sin ubicación cartográfica verificada."}</p>
        </>}
        {(panel==="generation"||panel==="price"||panel==="imports"||panel==="exports")&&day&&<>
          <p>{{generation:"Potencia media horaria · MW",price:"Precio mayorista · COP/kWh",imports:"Importación horaria por enlace · MW",exports:"Exportación horaria por enlace · MW"}[panel]}</p>
          <div className={styles.chartInteractive} onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();setChartHour(Math.max(0,Math.min(23,Math.round((e.clientX-r.left)/r.width*23))))}} onPointerLeave={()=>setChartHour(null)}>
            <Spark values={panel==="generation"?totals:panel==="price"?day.price:linkSeries(panel)} active={chartHour??hour} color={panel==="generation"?"#82b69a":panel==="imports"?"#d39b59":panel==="exports"?"#85b3a4":"#d4d6d8"} area={panel==="generation"}/>
          </div>
          <p>{time(chartHour??hour)} · <b>{panel==="generation"?num(totals[chartHour??hour]):panel==="price"?num(day.price[chartHour??hour]):num(atHour(panel,chartHour??hour))}</b> {panel==="price"?"COP/kWh":"MW"}</p>
          {(panel==="imports"||panel==="exports")&&day.interchanges?.map(item=><div className={styles.detailRow} key={item.link}><span>{item.link}</span><b>{num(item[panel][chartHour??hour])} MW</b></div>)}
          {panel==="generation"&&<div className={styles.detailRow}><span>Demanda real SIN</span><b>{day.demand[chartHour??hour]==null?"Sin dato":num(day.demand[chartHour??hour])+" MW"}</b></div>}
          {panel==="generation"&&<><div className={styles.detailRow}><span><Co2Rounded/> Factor de emisiones</span><b>{num(day.emissionFactor[chartHour??hour])} gCO₂e/kWh</b></div><div className={styles.detailRow}><span>Consumo térmico registrado</span><b>{num(day.fuelConsumption.reduce((a,r)=>a+(r.values[chartHour??hour]||0),0))} MBTU</b></div>{kinds.map(k=><div className={styles.detailRow} key={k}><span><i style={{background:kindColors[k]}}/> {kindLabels[k]}</span><b>{num(day.plants.some(p=>p.kind===k&&p.hours[chartHour??hour]!=null)?day.plants.reduce((n,p)=>n+(p.kind===k?(p.hours[chartHour??hour]??0):0),0):null,0)} MW</b></div>)}</>}
          {panel==="price"&&<p>El precio de bolsa es mayorista y difiere de la tarifa final del hogar.</p>}
        </>}
        {panel==="reservoir"&&day&&<>
          <p>Volumen útil del sistema · {dateLabel(date,true)} · {num(day.reservoirPct)}%</p>
          {day.reservoirs.map(r=><div className={styles.detailRow} key={r.name}><span>{r.name}</span><b>{r.pct==null?"Sin dato":num(r.pct)+"%"}</b></div>)}
          <h3>Caudales de ríos</h3>
          {day.rivers.map(r=><div className={styles.detailRow} key={r.name}><span>{r.name}<small>Media histórica {num(r.historical)} m³/s</small></span><b>{num(r.flow)} m³/s</b></div>)}
        </>}
        {(panel==="imports"||panel==="exports")&&<p>XM publica energía transferida por enlace en kWh. Se expresa como potencia media durante el intervalo horario. Cero y dato ausente se distinguen en la serie original.</p>}
        {panel==="cuts"&&day&&<>
          <p>Energía no atendida por subárea. Los eventos diarios no se ubican en puntos del mapa.</p>
          {day.cuts.length?day.cuts.map((c,i)=><div className={styles.detailRow} key={i}><span>{c.name}<small>{c.kind}</small>{c.description&&<small>{c.description}</small>}{c.start&&<small>{c.start} – {c.end}</small>}</span><b>{num(c.mwh)} MWh</b></div>):<p>Sin datos publicados para este corte.</p>}
        </>}
      </aside>}
      <section className={styles.dock} aria-label="Indicadores y línea de tiempo">
        <div className={styles.metrics}>{metricCards.map(m=><button key={m.id} className={panel===m.id?styles.metricActive:""} onClick={()=>open(m.id)}>
          <span className={styles.metricLabel}>{m.label}</span><strong>{m.value}</strong><small>{m.sub}</small>
          {!!m.values.length&&<div className={styles.miniSpark}><Spark values={m.values} active={hour}/></div>}
        </button>)}</div>
        <div className={styles.timeline}>
          <button className={styles.play} onClick={()=>setPlaying(v=>!v)} disabled={!latest} aria-label={playing?"Pausar":"Reproducir"}>{playing?<PauseRounded/>:<PlayArrowRounded/>}</button>
          <div className={styles.current}><b>{time(hour)}</b><small>{date?dateLabel(date,true):"—"}</small></div>
          <div className={styles.sliderWrap}>
            <input aria-label="Hora del corte histórico" type="range" min={0} max={167} value={index} disabled={!latest} onChange={e=>{setIndex(Number(e.target.value));setPlaying(false)}}/>
            <div className={styles.days}>{Array.from({length:7},(_,i)=><button key={i} className={i===dayIndex?styles.dayActive:""} onClick={()=>{setIndex(i*24+hour);setPlaying(false)}}>{latest?dateLabel(shift(latest,i-6),true):"—"}</button>)}</div>
          </div>
        </div>
        <div className={styles.legend}>
          {kinds.filter(k=>k!=="otra").map(k=><button key={k} onClick={()=>toggle(k)} className={!visible.has(k)?styles.dimmed:""}><Illustration kind={k} size={20}/><i style={{background:kindColors[k]}}/>{kindLabels[k]}</button>)}
          <span className={styles.credit}>© {new Date().getFullYear()} Fundación Munay Sune · v{buildInfo.version} · Datos XM · © OpenStreetMap</span>
        </div>
      </section>
      {!day&&latest&&<div className={styles.loadingPill}>Cargando corte seleccionado…</div>}
      {error&&<div className={styles.errorPill}>{error} <button onClick={()=>window.location.reload()}>Reintentar</button></div>}
    </main>
  </div>;
}
