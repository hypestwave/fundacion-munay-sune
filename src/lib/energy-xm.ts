export const xmSource = "https://servapibi.xm.com.co";
export const xmMetrics = [
  { id:"Gene", label:"Generación neta", period:"hourly", unit:"kWh" },
  { id:"DemaReal", label:"Demanda real", period:"hourly", unit:"kWh" },
  { id:"AporEner", label:"Aportes hídricos en energía", period:"daily", unit:"kWh" },
] as const;

export function colombiaYesterday() {
  return new Date(Date.now() - 5*3600000 - 86400000).toISOString().slice(0,10);
}

export type XmSeries = { metricId:string; label:string; unit:string; date:string; values:{period:string; value:number}[] };

export async function fetchXmSeries(date = colombiaYesterday()):Promise<XmSeries[]> {
  const start=new Date(Date.parse(date)-7*86400000).toISOString().slice(0,10);
  return Promise.all(xmMetrics.map(async metric => {
    const response = await fetch(xmSource + "/" + metric.period, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({MetricId:metric.id,StartDate:start,EndDate:date,Entity:"Sistema"}),
      signal:AbortSignal.timeout(18000), cache:"no-store"
    });
    if (!response.ok) throw new Error("XM no respondió correctamente.");
    const data = await response.json();
    const rows = Array.isArray(data.Items) ? data.Items.filter((r:{Date:string}) => r.Date?.slice(0,10)>=start && r.Date?.slice(0,10)<=date)
      .sort((a:{Date:string},b:{Date:string})=>b.Date.localeCompare(a.Date)) : [];
    const values:{period:string; value:number}[] = [];
    let availableDate=date;
    for (const row of rows) {
      const entities = row.HourlyEntities || row.DailyEntities || [];
      const entity = entities.find((e:{Id:string}) => e.Id === "Sistema");
      if (!entity) continue;
      const fields=entity.Values || (entity.Value!=null?{Diario:entity.Value}:{});
      for (const [key, raw] of Object.entries(fields)) {
        if (key === "code" || raw === null || raw === "") continue;
        const value = Number(raw);
        if (Number.isFinite(value)) values.push({period:key,value});
      }
      if(values.length){availableDate=row.Date.slice(0,10);break;}
    }
    return {metricId:metric.id,label:metric.label,unit:metric.unit,date:availableDate,values};
  }));
}
