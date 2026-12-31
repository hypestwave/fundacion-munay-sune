export type SimemRecord=Record<string,string|number|null>;
const ids={generation:"055A4D",price:"EC6945",demand:"14fabb",cuts:"3C77AF"} as const;
export type SimemKind=keyof typeof ids;
async function records(id:string,date:string):Promise<SimemRecord[]>{
  const url=new URL("https://www.simem.co/backend-files/api/PublicData");
  url.search=new URLSearchParams({datasetId:id,startDate:date,endDate:date}).toString();
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error("SIMEM no disponible");
  const j=await r.json();return Array.isArray(j.result?.records)?j.result.records:[];
}
export async function simemDay(date:string){
  const entries=await Promise.all((Object.entries(ids) as [SimemKind,string][]).map(async([key,id])=>{
    try{return [key,await records(id,date)] as const;}catch{return [key,null] as const;}
  }));
  return Object.fromEntries(entries) as Record<SimemKind,SimemRecord[]|null>;
}
function versionRank(v:unknown):number {
  const s=String(v||"");if(s==="TX2")return 2;if(s==="TX1")return 1;return 0;
}
export function latestRecords(rows:SimemRecord[],key:(r:SimemRecord)=>string){
  const selected=new Map<string,SimemRecord>();
  for(const r of rows){const k=key(r),old=selected.get(k);if(!old||versionRank(r.Version)>versionRank(old.Version))selected.set(k,r);}
  return [...selected.values()];
}
export function localHour(value:unknown):number|null{
  const m=String(value||"").match(/^\d{4}-\d{2}-\d{2}[ T](\d{2}):/);
  return m&&Number(m[1])<24?Number(m[1]):null;
}
