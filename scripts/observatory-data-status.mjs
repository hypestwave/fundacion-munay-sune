import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import { readFileSync, readdirSync } from 'node:fs';
nextEnv.loadEnvConfig(process.cwd(), true);
const url=new URL(process.env.DATABASE_URL);
const ca=process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE,'utf8') : undefined);
const db=await mysql.createConnection({host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1),ssl:{ca,rejectUnauthorized:true,minVersion:'TLSv1.2'}});
try {
  const index=JSON.parse(readFileSync('public/documentos/biblioteca/indice-local.json','utf8'));
  console.log('Biblioteca en repositorio',JSON.stringify({documents:index.documents.length,pages:index.documents.reduce((s,d)=>s+d.pageCount,0),searchablePages:index.documents.reduce((s,d)=>s+d.searchablePages,0),terms:Object.keys(index.termPages).length}));
  const [sources]=await db.query(`SELECT s.title,s.connector,s.dataset_id datasetId,s.update_frequency frequency,s.active,s.last_sync_at lastSync,s.last_sync_status status,s.backfill_complete backfillComplete,(SELECT COUNT(*) FROM fms_source_records r WHERE r.source_id=s.id) metadataRecords,(SELECT COUNT(*) FROM fms_source_documents d WHERE d.source_id=s.id) documents FROM fms_observatory_sources s ORDER BY s.id`);
  if(process.argv.includes('--remote')) for(const source of sources) {
    if(source.connector!=="SOCRATA" || !source.datasetId) continue;
    try {
      const response=await fetch(`https://datos.gov.co/resource/${encodeURIComponent(source.datasetId)}.json?%24select=count%28%2A%29`,{signal:AbortSignal.timeout(15000)});
      if(!response.ok) throw Error(`HTTP ${response.status}`);
      const data=await response.json(); source.remoteRecords=Number(data[0]?.count ?? 0);
    } catch(error) { source.remoteCountError=String(error); }
  }
  console.log('Fuentes en base configurada',JSON.stringify(sources,null,2));
  const [catalog]=await db.query(`SELECT (SELECT COUNT(*) FROM fms_publications WHERE status='PUBLISHED') publications,(SELECT COUNT(*) FROM fms_norms) norms,(SELECT COUNT(*) FROM fms_legislative_agenda) agenda,(SELECT COUNT(*) FROM fms_source_documents) archivedDocuments,(SELECT COUNT(*) FROM fms_source_records) metadataRecords`);
  console.log('Catálogos',JSON.stringify(catalog[0]));
} finally {await db.end()}
