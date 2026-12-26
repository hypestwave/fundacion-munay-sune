import { createHash } from "node:crypto";
import { getPool } from "./db";
import { audit } from "./auth";

type Source = {id:number;sourceKey:string;title:string;sourceUrl:string;apiUrl:string|null};
type Candidate = {title:string;url:string};
const userAgent="MunaySuneObservatorio/1.0 (+https://fundacion-munay-sune.vercel.app)";
const sha=(value:Uint8Array|string)=>createHash("sha256").update(value).digest("hex");
const clean=(value:string)=>value.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&#x27;|&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/\s+/g," ").trim();
const officialHost=(hostname:string)=>hostname==="senado.gov.co"||hostname.endsWith(".senado.gov.co")||hostname==="corteconstitucional.gov.co"||hostname.endsWith(".corteconstitucional.gov.co")||hostname==="mininterior.gov.co"||hostname.endsWith(".mininterior.gov.co");

async function getText(url:string){const response=await fetch(url,{headers:{Accept:"text/html,application/xhtml+xml", "User-Agent":userAgent},signal:AbortSignal.timeout(25000),cache:"no-store"});if(!response.ok)throw new Error(`El portal oficial respondió HTTP ${response.status}.`);return response.text();}
function anchors(html:string,base:string):Candidate[]{const found:Candidate[]=[];const regex=/<a\b([^>]*?)href\s*=\s*(["'])(.*?)\2([^>]*)>([\s\S]*?)<\/a\s*>/gi;let match:RegExpExecArray|null;while((match=regex.exec(html))){try{const url=new URL(match[3].replace(/&amp;/gi,"&"),base);if(!officialHost(url.hostname))continue;const title=clean(match[5]);if(/\.pdf(?:$|\?)/i.test(url.href)||/\/file(?:\?|$)/i.test(url.pathname+url.search))found.push({title,url:url.href});}catch{}}
  return found;
}
async function candidatesFor(source:Source):Promise<Candidate[]>{
  if(source.sourceKey==="mininterior-procedimiento-consulta-previa"){if(!source.apiUrl)throw new Error("Falta la URL oficial del documento.");return[{title:source.title,url:source.apiUrl}];}
  if(source.sourceKey==="senado-agenda-legislativa"){
    const html=await getText(source.apiUrl||source.sourceUrl);const options=anchors(html,source.sourceUrl).filter(item=>/agenda-legislativa-actual/i.test(item.url)&&/\/file(?:\?|$)/i.test(new URL(item.url).pathname+new URL(item.url).search));
    if(!options.length)throw new Error("No se encontró un PDF de agenda legislativa en el índice oficial del Senado.");
    const pathSlug=decodeURIComponent(new URL(options[0].url).pathname.split("/").filter(Boolean).at(-2)||"").replace(/^\d+-/,"").replace(/[-_]+/g," ").replace(/\b\p{L}/gu,letter=>letter.toUpperCase());
    return [{...options[0],title:/agenda/i.test(options[0].title)?options[0].title:(pathSlug||"Agenda legislativa semanal del Senado")}];
  }
  if(source.sourceKey==="corte-boletines-jurisprudencia"){
    const html=await getText(source.apiUrl||source.sourceUrl);const options=anchors(html,source.sourceUrl);const thematic=options.find(item=>/consulta\s+previa/i.test(item.title+" "+item.url));
    const monthly=options.find(item=>/boletin.*(?:sentencias|tutela|constitucionalidad)/i.test(item.title+" "+item.url));
    if(thematic)return [thematic,...(monthly&&monthly.url!==thematic.url?[monthly]:[])];
    if(monthly)return [monthly];
    const months=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
    const now=new Date();
    for(let offset=0;offset<13;offset++){const date=new Date(now.getFullYear(),now.getMonth()-offset,1);const month=months[date.getMonth()];const year=date.getFullYear();const url=`https://www.corteconstitucional.gov.co/relatoria/boletines/Boletin/Boletin-sentencias-de-tutela-y-constitucionalidad-${month}-${year}.pdf`;try{const response=await fetch(url,{method:"HEAD",headers:{"User-Agent":userAgent},signal:AbortSignal.timeout(9000),cache:"no-store"});if(response.ok&&response.headers.get("content-type")?.toLowerCase().includes("application/pdf"))return[{title:`Boletín de sentencias de tutela y constitucionalidad · ${month} ${year}`,url}]}catch{}}
    return [{title:"Boletín de jurisprudencia · marzo 2026 · incluye C-448/25",url:"https://www.corteconstitucional.gov.co/relatoria/boletines/Boletin/Boletin-sentencias-de-tutela-y-constitucionalidad-marzo-2026.pdf"}];
  }
  throw new Error("La fuente documental no tiene un conector de captura periódica configurado.");
}

async function fetchPdf(candidate:Candidate){
  const initial=new URL(candidate.url);if(!officialHost(initial.hostname))throw new Error("Se rechazó una URL de documento fuera de los dominios oficiales configurados.");
  const response=await fetch(candidate.url,{headers:{Accept:"application/pdf,*/*;q=0.8","User-Agent":userAgent},signal:AbortSignal.timeout(45000),cache:"no-store",redirect:"follow"});
  if(!response.ok)throw new Error(`La descarga del documento respondió HTTP ${response.status}.`);
  if(!officialHost(new URL(response.url).hostname))throw new Error("El documento redirigió fuera del dominio oficial.");
  const mime=(response.headers.get("content-type")||"").split(";")[0].toLowerCase();if(mime!=="application/pdf")throw new Error(`El origen no entregó application/pdf (${mime||"sin tipo"}).`);
  const declared=Number(response.headers.get("content-length")||0);if(declared>20*1024*1024)throw new Error("El PDF supera el límite de archivo de 20 MB.");
  const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length<8||bytes.length>20*1024*1024||new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw new Error("El archivo recibido no es un PDF válido o supera 20 MB.");
  return{bytes,mime,hash:sha(bytes),url:response.url};
}

export async function syncOfficialDocuments(source:Source,userId:number|null){
  const db=getPool();const [runResult]:any=await db.execute("INSERT INTO source_sync_runs(source_id,user_id,status) VALUES(?,?,'RUNNING')",[source.id,userId]);const runId=Number(runResult.insertId);
  try{
    const candidates=await candidatesFor(source);let inserted=0,updated=0;
    for(const candidate of candidates){const file=await fetchPdf(candidate);const key=sha(file.url);const [existing]:any=await db.execute("SELECT id,sha256 FROM source_documents WHERE source_id=? AND document_key=? LIMIT 1",[source.id,key]);
      if(!existing.length)inserted++;else if(existing[0].sha256!==file.hash)updated++;
      await db.execute("INSERT INTO source_documents(source_id,document_key,title,original_url,mime_type,byte_size,sha256,content) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE title=VALUES(title),original_url=VALUES(original_url),mime_type=VALUES(mime_type),byte_size=VALUES(byte_size),content=IF(sha256<>VALUES(sha256),VALUES(content),content),sha256=VALUES(sha256),fetched_at=CURRENT_TIMESTAMP",[source.id,key,candidate.title||source.title,file.url,file.mime,file.bytes.length,file.hash,Buffer.from(file.bytes)]);
    }
    const [totals]:any=await db.execute("SELECT COUNT(*) total,COALESCE(SUM(byte_size),0) bytes FROM source_documents WHERE source_id=?",[source.id]);const details=`PDF oficiales guardados en la base local. ${inserted} nuevos, ${updated} reemplazados, ${candidates.length-inserted-updated} sin cambios; ${totals[0].total} documentos archivados (${Number(totals[0].bytes).toLocaleString("es-CO")} bytes).`;
    await db.execute("UPDATE source_sync_runs SET status='SUCCEEDED',records_received=?,records_inserted=?,records_updated=?,finished_at=NOW(),details=? WHERE id=?",[candidates.length,inserted,updated,details,runId]);
    await db.execute("UPDATE observatory_sources SET last_sync_at=NOW(),last_sync_status='SUCCEEDED',last_sync_count=?,last_error=NULL WHERE id=?",[candidates.length,source.id]);
    if(userId)await audit(userId,"SOURCE_DOCUMENT_SYNC_SUCCEEDED","observatory_source",String(source.id),{runId,inserted,updated,documents:candidates.length});
    return{httpStatus:200,body:{ok:true,status:"SUCCEEDED",runId,received:candidates.length,inserted,updated,details}};
  }catch(error){const message=error instanceof Error?error.message.slice(0,1800):"Falló la descarga documental.";await db.execute("UPDATE source_sync_runs SET status='FAILED',finished_at=NOW(),error_message=? WHERE id=?",[message,runId]);await db.execute("UPDATE observatory_sources SET last_sync_at=NOW(),last_sync_status='FAILED',last_error=? WHERE id=?",[message,source.id]);if(userId)await audit(userId,"SOURCE_DOCUMENT_SYNC_FAILED","observatory_source",String(source.id),{runId,error:message});return{httpStatus:502,body:{error:message,runId}};}
}
