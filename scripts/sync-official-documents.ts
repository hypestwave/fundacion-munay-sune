import nextEnv from "@next/env";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const {loadEnvConfig}=nextEnv;
loadEnvConfig(process.cwd(),true);
const {getPool}=await import("../src/lib/db");
const {syncExternalSource}=await import("../src/lib/source-sync");
const db=getPool();
try{const [sources]:any=await db.execute("SELECT id,source_key sourceKey FROM fms_observatory_sources WHERE active=1 AND connector='DOCUMENTAL' ORDER BY id");for(const source of sources){const result=await syncExternalSource(Number(source.id),null);console.log(`${source.sourceKey}: ${JSON.stringify(result.body)}`)}const folder=resolve("public/documentos/fuentes-oficiales");mkdirSync(folder,{recursive:true});const [files]:any=await db.execute("SELECT s.source_key sourceKey,d.title,d.content FROM fms_source_documents d JOIN fms_observatory_sources s ON s.id=d.source_id WHERE d.id=(SELECT MAX(latest.id) FROM fms_source_documents latest WHERE latest.source_id=d.source_id) AND s.active=1 ORDER BY s.source_key");for(const file of files){const name=`${file.sourceKey}.pdf`;writeFileSync(resolve(folder,name),file.content);console.log(`PDF local: ${name} · ${file.title}`)}}finally{await db.end()}
