import { unstable_cache } from "next/cache";
import locations from "../data/energy-locations.json";
import reference from "../data/energy-atlas-reference.json";
import { simemDay, latestRecords, localHour } from "./simem-atlas";

type Entity = { Id?:string; Code?:string; Name?:string; Value?:string|number; Values?:Record<string,string|number|null> };
type XmRow = { Date:string; HourlyEntities?:Entity[]; DailyEntities?:Entity[]; ListEntities?:Entity[] };
type Kind = "agua"|"termica"|"solar"|"eolica"|"cogeneracion"|"otra";
export type AtlasPlant = {code:string;name:string;kind:Kind;capacityMw:number|null;hours:(number|null)[];location:{lat:number;lng:number;label:string;approximate:boolean}|null};
export type AtlasDay = {date:string;plants:AtlasPlant[];price:(number|null)[];demand:(number|null)[];reservoirPct:number|null;reservoirs:{name:string;pct:number|null}[];cuts:{name:string;kind:string;mwh:number;description?:string;start?:string;end?:string}[];rivers:{name:string;flow:number|null;historical:number|null}[];interchanges?:{link:string;imports:(number|null)[];exports:(number|null)[]}[];emissionFactor:(number|null)[];fuelConsumption:{code:string;fuel:string;values:(number|null)[]}[];warnings:string[];retrievedAt:string;provenance:{generation:string;price:string;demand:string;cuts:string;emissions:string;fuel:string}};
const endpoint="https://servapibi.xm.com.co";
async function query(period:string,metric:string,entity:string,start:string,end=start):Promise<XmRow[]> {
  const r=await fetch(endpoint+"/"+period,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({MetricId:metric,Entity:entity,StartDate:start,EndDate:end}),signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error("Fuente XM no disponible");
  const data=await r.json();return Array.isArray(data.Items)?data.Items:[];
}
const number=(v:unknown):number|null=>v==null||v===""||!Number.isFinite(Number(v))?null:Number(v);
function hours(entity?:Entity):(number|null)[] {
  return Array.from({length:24},(_,i)=>number(entity?.Values?.["Hour"+String(i+1).padStart(2,"0")]));
}
function kindOf(value:string):Kind {
  const s=value.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(s.includes("HIDRA"))return "agua";
  if(s.includes("COGENER"))return "cogeneracion";
  if(s.includes("TERM"))return "termica";
  if(s.includes("SOLAR"))return "solar";
  if(s.includes("EOL"))return "eolica";
  return "otra";
}
const catalog=unstable_cache(async()=>{
  const rows=await query("lists","ListadoRecursos","Sistema",new Date().toISOString().slice(0,10));
  return rows.flatMap(r=>r.ListEntities||[]).map(e=>e.Values||{});
},["energy-atlas-resource-catalog-v1"],{revalidate:86400});

export const latestAtlasDate=unstable_cache(async()=>{
  const end=new Date(Date.now()-5*3600000-86400000).toISOString().slice(0,10);
  const start=new Date(Date.parse(end)-7*86400000).toISOString().slice(0,10);
  try {
    const rows=await query("hourly","Gene","Sistema",start,end);
    return rows.filter(r=>r.HourlyEntities?.some(e=>e.Values)).map(r=>r.Date.slice(0,10)).sort().at(-1)||reference.date;
  } catch { return reference.date; }
},["energy-atlas-latest-v2"],{revalidate:1800});

export const getAtlasDay=unstable_cache(async(date:string):Promise<AtlasDay>=>{
  const specs=[
    ["hourly","Gene","Recurso"],["daily","CapEfecNeta","Recurso"],
    ["hourly","PrecBolsNaci","Sistema"],["hourly","DemaReal","Sistema"],
    ["daily","PorcVoluUtilDiar","Sistema"],["daily","DemaNoAtenProg","Subarea"],
    ["daily","DemaNoAtenNoProg","Subarea"],["daily","AporCaudal","Rio"],["daily","AporCaudalMediHist","Rio"],
    ["daily","PorcVoluUtilDiar","Embalse"],["hourly","ImpoEner","Enlace"],["hourly","ExpoEner","Enlace"],
    ["hourly","factorEmisionCO2e","Sistema"],["hourly","ConsCombustibleMBTU","Recurso"]
  ];
  const [results,simem]=await Promise.all([Promise.allSettled([...specs.map(([p,m,e])=>query(p,m,e,date)),catalog()]),simemDay(date)]);
  const warnings:string[]=[];
  const rows=specs.map((s,i)=>{const r=results[i];if(r.status==="rejected"){warnings.push(s[1]);return []}return (r.value as XmRow[]).filter(x=>x.Date.slice(0,10)===date)});
  const catalogResult=results[specs.length];
  const cat=catalogResult.status==="fulfilled"?catalogResult.value as Record<string,string|number|null>[]:[];
  if(!cat.length)warnings.push("ListadoRecursos");
  const names=new Map(cat.map(c=>[String(c.Code),c]));
  const capacities=new Map(rows[1].flatMap(r=>r.DailyEntities||[]).map(e=>[String(e.Code),number(e.Value)]));
  let plants:AtlasPlant[]=rows[0].flatMap(r=>r.HourlyEntities||[]).flatMap(e=>{
    const code=String(e.Values?.code||e.Code||"");if(!code)return [];
    const info=names.get(code);const loc=(locations as Record<string,{lat:number;lng:number;label:string;approximate:boolean}>)[code]||null;
    return [{code,name:String(info?.Name||code),kind:kindOf(String(info?.Type||"")),
      capacityMw:capacities.get(code)==null?null:capacities.get(code)!/1000,
      hours:hours(e).map(v=>v==null?null:v/1000),location:loc}];
  });
  const systemHour=(i:number)=>hours(rows[i][0]?.HourlyEntities?.find(e=>e.Id==="Sistema"));
  const reservoir=number(rows[4][0]?.DailyEntities?.find(e=>e.Id==="Sistema")?.Value);
  let cuts:AtlasDay["cuts"]=([5,6] as const).flatMap((idx)=>rows[idx].flatMap(r=>r.DailyEntities||[]).flatMap(e=>{
    const value=number(e.Value);return value==null?[]:[{name:e.Name||e.Code||e.Id||"Subárea",kind:idx===5?"Programada":"No programada",mwh:value/1000}];
  }));
  const historical=new Map(rows[8].flatMap(r=>r.DailyEntities||[]).map(e=>[e.Name||e.Code||"",number(e.Value)]));
  const rivers=rows[7].flatMap(r=>r.DailyEntities||[]).map(e=>({name:e.Name||e.Code||"Río",flow:number(e.Value),historical:historical.get(e.Name||e.Code||"")??null}));
  const reservoirs=rows[9].flatMap(r=>r.DailyEntities||[]).map(e=>({name:e.Name||e.Code||"Embalse",pct:number(e.Value)==null?null:number(e.Value)!*100}));
  const links=new Map<string,NonNullable<AtlasDay["interchanges"]>[number]>();
  for(const idx of [10,11])for(const row of rows[idx])for(const e of row.HourlyEntities||[]){
    const link=String(e.Values?.code||e.Name||e.Code||"Enlace");
    const item=links.get(link)||{link,imports:Array<number|null>(24).fill(null),exports:Array<number|null>(24).fill(null)};
    item[idx===10?"imports":"exports"]=hours(e).map(v=>v==null?null:v/1000);
    links.set(link,item);
  }
  const interchanges=[...links.values()];
  const emissionFactor=systemHour(12),fuelConsumption=rows[13].flatMap(r=>r.HourlyEntities||[]).map(e=>({code:String(e.Values?.code||e.Code||""),fuel:String(e.Values?.Name||e.Name||"Combustible"),values:hours(e)}));
  const provenance={generation:"XM",price:"XM",demand:"XM",cuts:"XM",emissions:"XM",fuel:"XM"};
  if(simem.generation?.length){
    const unique=latestRecords(simem.generation,r=>[r.CodigoPlanta,r.FechaHora,r.CodigoSICAgente].join("|"));
    const grouped=new Map<string,(number|null)[]>();
    for(const r of unique){const h=localHour(r.FechaHora),v=number(r.Valor),code=String(r.CodigoPlanta||"");
      if(h==null||v==null||!code||r.CodigoVariable!=="GReal")continue;
      const values=grouped.get(code)||Array<number|null>(24).fill(null);
      values[h]=(values[h]??0)+v/1000;grouped.set(code,values);
    }
    if(grouped.size){plants=[...grouped].map(([code,values])=>{
      const info=names.get(code),loc=(locations as Record<string,{lat:number;lng:number;label:string;approximate:boolean}>)[code]||null;
      const cap=capacities.get(code);
      return {code,name:String(info?.Name||code),kind:kindOf(String(info?.Type||"")),capacityMw:cap==null?null:cap/1000,hours:values,location:loc};
    });provenance.generation="SIMEM";}
  }else warnings.push("SIMEM · generación");
  let price=systemHour(2);
  if(simem.price?.length){
    const values=Array<number|null>(24).fill(null);
    for(const r of latestRecords(simem.price.filter(r=>r.CodigoVariable==="PB_Nal"),r=>String(r.FechaHora))){
      const h=localHour(r.FechaHora);if(h!=null)values[h]=number(r.Valor);
    }
    if(values.some(v=>v!=null)){price=values;provenance.price="SIMEM";}
  }else warnings.push("SIMEM · precio");
  const demand=systemHour(3);
  if(simem.demand?.length){
    const unique=latestRecords(simem.demand,r=>[r.FechaHora,r.CodigoSICAgente,r.TipoMercado].join("|"));
    for(const r of unique){const h=localHour(r.FechaHora),v=number(r.Valor);if(h!=null&&v!=null)demand[h]=(demand[h]??0)+v/1000;}
    if(unique.length)provenance.demand="SIMEM";
  }
  if(simem.cuts?.length)cuts=simem.cuts.flatMap(r=>{const energy=number(r.EnergiaNoAtendida);return energy==null?[]:[{name:String(r.CodigoSubAreaOperativa||"Subárea"),kind:String(r.OrigenEvento||"Sin clasificación"),
    mwh:energy/1000,description:String(r.DescripcionEvento||""),start:String(r.FechaHoraInicio||""),end:String(r.FechaHoraFin||"")}]});
  else if(cuts.length||simem.cuts===null){if(simem.cuts===null)warnings.push("SIMEM · energía no atendida");provenance.cuts="XM";}
  if(!plants.length){
    if(date===reference.date)return {...reference as unknown as AtlasDay,interchanges:[],emissionFactor:Array<number|null>(24).fill(null),fuelConsumption:[],warnings:["Corte de respaldo almacenado localmente."]};
    throw Error("No hay generación disponible para este corte.");
  }
  return {date,plants,price,demand,reservoirPct:reservoir==null?null:reservoir*100,reservoirs,cuts,rivers,interchanges,emissionFactor,fuelConsumption,warnings,provenance,retrievedAt:new Date().toISOString()};
},["energy-atlas-day-v3"],{revalidate:3600});
