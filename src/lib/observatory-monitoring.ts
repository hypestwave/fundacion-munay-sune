import { getPool } from "./db";

const dateParts = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"America/Bogota", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(new Date());
  const get = (key:string) => parts.find(p=>p.type===key)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

// Each batch links source rows to catalog IDs. Existing catalog records are retained.
export async function normalizeCatalogBatch() {
  const db=getPool();
  const [rows]:any=await db.query(`SELECT r.id,r.external_key externalKey,r.payload,r.payload_hash payloadHash,s.source_key sourceKey,l.target_kind targetKind,l.target_id targetId FROM source_records r JOIN observatory_sources s ON s.id=r.source_id LEFT JOIN catalog_source_links l ON l.source_record_id=r.id WHERE s.source_key IN ('suin-normas','jurisprudencia-indigena-consejo-estado') AND (l.source_record_id IS NULL OR BINARY l.payload_hash<>BINARY r.payload_hash) ORDER BY r.id LIMIT 500`);
  const [existingNorms]:any=await db.query("SELECT id,title FROM norms WHERE source_url='https://www.datos.gov.co/d/fiev-nid6'");
  const [existingCases]:any=await db.query("SELECT id,external_id externalId FROM legislative_agenda WHERE agenda_type='JUDICIAL' AND source_url='https://www.datos.gov.co/d/shrb-iwqu'");
  const normIds=new Map<string,number>(existingNorms.map((n:any)=>[n.title,Number(n.id)]));
  const caseIds=new Map<string,number>(existingCases.map((n:any)=>[n.externalId,Number(n.id)]));
  const links:unknown[][]=[];
  let normalized=0, skipped=0;
  for(const row of rows) {
    let x:any; try{x=typeof row.payload==="string"?JSON.parse(row.payload):row.payload}catch{skipped++;links.push([row.id,"SKIPPED",0,row.payloadHash]);continue}
    const suin=row.sourceKey==="suin-normas";
    let targetId=Number(row.targetId||0), kind=suin?"NORM":"JUDICIAL";
    if(suin) {
      const type=String(x.tipo||x.tipo_de_norma||"Norma").trim(), num=String(x.n_mero||x.numero||"").trim(), year=String(x.a_o||x.ano||"").trim();
      if(!num||!year){skipped++;links.push([row.id,"SKIPPED",0,row.payloadHash]);continue}
      const title=`${type} ${num} de ${year}`.slice(0,500), source="https://www.datos.gov.co/d/fiev-nid6";
      const summary=[x.subtipo,x.entidad,x.sector,x.materia&&`Materia: ${x.materia}`,x.vigencia&&`Vigencia reportada: ${x.vigencia}`].filter(Boolean).join(" · ").slice(0,6000);
      const fields=[title,/ley/i.test(type)?"Ley":type,String(x.sector||"Normativa nacional").slice(0,220),String(x.entidad||"SUIN-Juriscol").slice(0,220),/^\d{4}$/.test(year)?`${year}-01-01`:null,summary,source,String(x.vigencia||"Consultar ficha oficial").slice(0,100)];
      if(!targetId)targetId=normIds.get(title)||0;
      if(targetId) { if(row.targetId) await db.execute("UPDATE norms SET title=?,kind=?,category=?,authority=?,issued_on=?,summary=?,source_url=?,status=? WHERE id=?",[...fields,targetId]); }
      else {const [result]:any=await db.execute("INSERT INTO norms(title,kind,category,authority,issued_on,summary,source_url,status,jurisdiction) VALUES(?,?,?,?,?,?,?,?,'Colombia')",fields);targetId=Number(result.insertId);normIds.set(title,targetId)}
    } else {
      const code=String(x.n_mero_de_radicaci_n||x.radicacion||row.externalKey).slice(0,180), title=`Consejo de Estado · ${x.tipo_de_proceso||"Proceso"} · ${code}`.slice(0,700), date=String(x.fecha_de_la_decisi_n_dd_mm||"").slice(0,10), summary=[x.tema&&`Tema: ${x.tema}`,x.instancia&&`Instancia: ${x.instancia}`].filter(Boolean).join(" · ");
      if(!targetId)targetId=caseIds.get(code)||0;
      const fields=[title,/^\d{4}-\d\d-\d\d$/.test(date)?date:null,summary,code];
      if(targetId){if(row.targetId)await db.execute("UPDATE legislative_agenda SET title=?,decision_date=?,summary=?,case_code=? WHERE id=?",[...fields,targetId]);}
      else {const [result]:any=await db.execute("INSERT INTO legislative_agenda(title,decision_date,summary,case_code,external_id,agenda_type,court,status,category,source_url) VALUES(?,?,?,?,?,'JUDICIAL','Consejo de Estado','Providencia indexada en fuente abierta','Jurisprudencia indígena','https://www.datos.gov.co/d/shrb-iwqu')",[...fields,code]);targetId=Number(result.insertId);caseIds.set(code,targetId)}
    }
    links.push([row.id,kind,targetId,row.payloadHash]); normalized++;
  }
  if(links.length) await db.query(`INSERT INTO catalog_source_links(source_record_id,target_kind,target_id,payload_hash) VALUES ${links.map(()=>"(?,?,?,?)").join(",")} ON DUPLICATE KEY UPDATE target_kind=VALUES(target_kind),target_id=VALUES(target_id),payload_hash=VALUES(payload_hash)`,links.flat());
  return {processed:rows.length,normalized,skipped};
}

export async function captureObservatorySnapshot(normalization:unknown) {
  const db=getPool(), day=dateParts();
  const [[counts]]:any=await db.query(`SELECT (SELECT COUNT(*) FROM poas WHERE data_scope='CURRENT') poas,(SELECT COUNT(*) FROM poa_communities) relationships,(SELECT COUNT(DISTINCT community_id) FROM poa_communities) communities,(SELECT COUNT(*) FROM norms) norms,(SELECT COUNT(*) FROM legislative_agenda) agenda,(SELECT COUNT(*) FROM publications WHERE status='PUBLISHED') publications,(SELECT COUNT(*) FROM source_documents) documents,(SELECT COUNT(*) FROM source_records) metadataRecords,(SELECT COUNT(*) FROM source_records r LEFT JOIN catalog_source_links l ON l.source_record_id=r.id JOIN observatory_sources s ON s.id=r.source_id WHERE s.source_key IN ('suin-normas','jurisprudencia-indigena-consejo-estado') AND (l.source_record_id IS NULL OR BINARY l.payload_hash<>BINARY r.payload_hash)) pendingNormalization`);
  const [sources]:any=await db.query(`SELECT s.source_key sourceKey,s.title,s.connector,s.dataset_id datasetId,s.update_frequency frequency,s.last_sync_at lastSync,s.last_sync_status status,s.backfill_complete complete,(SELECT COUNT(*) FROM source_records r WHERE r.source_id=s.id) records,(SELECT COUNT(*) FROM source_documents d WHERE d.source_id=s.id) documents FROM observatory_sources s WHERE s.active=1 ORDER BY s.id`);
  await Promise.all(sources.filter((s:any)=>s.connector==="SOCRATA"&&s.datasetId).map(async(s:any)=>{
    s.remoteRecords=null;
    try {const response=await fetch(`https://datos.gov.co/resource/${encodeURIComponent(s.datasetId)}.json?%24select=count%28%2A%29`,{signal:AbortSignal.timeout(8000),cache:"no-store"});if(response.ok){const rows=await response.json();s.remoteRecords=Number(rows[0]?.count??0)}} catch { /* Coverage remains unknown when the source is unavailable. */ }
  }));
  const alerts=sources.filter((s:any)=>s.status!=="SUCCEEDED" || !s.lastSync || Date.now()-new Date(s.lastSync).valueOf()>48*3600000).map((s:any)=>({source:s.title,status:s.status}));
  const metrics=Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,Number(v)]));
  const payload={date:day,metrics,normalization};
  await db.execute(`INSERT INTO observatory_metric_snapshots(snapshot_date,metrics_json,coverage_json,alerts_json) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE metrics_json=VALUES(metrics_json),coverage_json=VALUES(coverage_json),alerts_json=VALUES(alerts_json)`,[day,JSON.stringify(payload),JSON.stringify(sources),JSON.stringify(alerts)]);
  const month=day.slice(0,7);
  const [history]:any=await db.execute("SELECT snapshot_date date,metrics_json metrics FROM observatory_metric_snapshots WHERE snapshot_date LIKE ? ORDER BY snapshot_date",[`${month}-%`]);
  const snapshots=history.map((h:any)=>({date:h.date,metrics:JSON.parse(h.metrics).metrics}));
  const first=snapshots[0]?.metrics||metrics;
  const changes=Object.fromEntries(Object.entries(metrics).map(([key,value])=>[key,value-Number(first[key]||0)]));
  const [stages]:any=await db.execute(`SELECT COALESCE(NULLIF(TRIM(stage),''),'Sin etapa') label,COUNT(*) value FROM poa_stage_events WHERE COALESCE(actual_on,admin_act_date)>=? AND COALESCE(actual_on,admin_act_date)<? GROUP BY label ORDER BY value DESC LIMIT 12`,[`${month}-01`,nextMonth(month)]);
  const [territories]:any=await db.execute(`SELECT COALESCE(NULLIF(TRIM(c.department),''),'Sin departamento') label,COUNT(DISTINCT e.poa_id) value FROM poa_stage_events e JOIN communities c ON c.id=e.community_id WHERE COALESCE(e.actual_on,e.admin_act_date)>=? AND COALESCE(e.actual_on,e.admin_act_date)<? GROUP BY label ORDER BY value DESC LIMIT 12`,[`${month}-01`,nextMonth(month)]);
  const report={month,asOf:day,baselineDate:snapshots[0]?.date||day,snapshotDays:snapshots.length,changes,snapshots,latest:metrics,stages,territories,alerts,coverage:sources,methodology:"Eventos por fecha de realización o acto. Los cambios comparan el primer corte disponible del mes con el último. Las relaciones no prueban afectación."};
  await db.execute(`INSERT INTO observatory_monthly_reports(report_month,report_json) VALUES(?,?) ON DUPLICATE KEY UPDATE report_json=VALUES(report_json)`,[month,JSON.stringify(report)]);
  return payload;
}

function nextMonth(month:string) {
  const [year,m]=month.split("-").map(Number);
  return new Date(Date.UTC(year,m,1)).toISOString().slice(0,10);
}
