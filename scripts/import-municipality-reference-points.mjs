import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import {readFileSync} from "node:fs";
const {loadEnvConfig}=nextEnv;loadEnvConfig(process.cwd(),true);
if(!process.env.DATABASE_URL)throw Error("DATABASE_URL_MISSING");
const url=new URL(process.env.DATABASE_URL);
const sslCA=process.env.MYSQL_SSL_CA_PEM||(process.env.MYSQL_SSL_CA_FILE?readFileSync(process.env.MYSQL_SSL_CA_FILE,"utf8"):"");
if(!sslCA)throw Error("MYSQL_SSL_CA_REQUIRED");
const source="https://www.datos.gov.co/resource/gdxc-w37w.json?$limit=2000";
const sourceUrl="https://www.datos.gov.co/d/gdxc-w37w";
const res=await fetch(source,{headers:{accept:"application/json"}});if(!res.ok)throw Error(`DIVIPOLA_DOWNLOAD_${res.status}`);
const raw=await res.json();
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim().replace(/\s+/g," ");
const num=s=>Number(String(s||"").replace(",","."));
const rows=raw.map(x=>({code:String(x.cod_mpio||"").padStart(5,"0"),department:x.dpto||"",municipality:x.nom_mpio||"",latitude:num(x.latitud),longitude:num(x.longitud)})).filter(x=>/^\d{5}$/.test(x.code)&&Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)&&x.latitude>=-5&&x.latitude<=14&&x.longitude>=-84&&x.longitude<=-66);
if(rows.length<1000)throw Error(`DIVIPOLA_INCOMPLETE_${rows.length}`);
const db=await mysql.createConnection({host:url.hostname,port:+(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1),ssl:{ca:sslCA,rejectUnauthorized:true,minVersion:"TLSv1.2"},connectTimeout:20000});
try{
  for(let i=0;i<rows.length;i+=200){const b=rows.slice(i,i+200),values=b.map(()=>"(?,?,?,?,?,?,?)").join(",");const args=b.flatMap(x=>[x.code,x.department,x.municipality,x.latitude,x.longitude,sourceUrl,"2024-12-30"]);await db.execute(`INSERT INTO municipality_reference_points(dane_municipality,department,municipality,latitude,longitude,source_url,source_updated_on) VALUES ${values} ON DUPLICATE KEY UPDATE department=VALUES(department),municipality=VALUES(municipality),latitude=VALUES(latitude),longitude=VALUES(longitude),source_url=VALUES(source_url),source_updated_on=VALUES(source_updated_on)`,args)}
  const [communities]=await db.query("SELECT id,department,municipality FROM communities WHERE municipality IS NOT NULL AND municipality<>''");
  const aliases=new Map([["BOGOTA|BOGOTA","BOGOTA D C|BOGOTA D C"],["BOGOTA D C|BOGOTA","BOGOTA D C|BOGOTA"],["ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES","SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES"],["ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA","SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA"],["SAN ANDRES Y PROVIDENCIA|SAN ANDRES","SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES"],["SAN ANDRES Y PROVIDENCIA|PROVIDENCIA","SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA"]]);
  const refKeys=new Map(rows.map(x=>[`${norm(x.department)}|${norm(x.municipality)}`,x.code]));
  const updates=[];for(const c of communities){let key=`${norm(c.department)}|${norm(c.municipality)}`;key=aliases.get(key)||key;const code=refKeys.get(key);if(code)updates.push([Number(c.id),code])}
  for(let i=0;i<updates.length;i+=200){const b=updates.slice(i,i+200),cases=b.map(()=>"WHEN ? THEN ?").join(" "),ids=b.map(x=>x[0]),args=b.flatMap(x=>x);await db.execute(`UPDATE communities SET dane_municipality=CASE id ${cases} ELSE dane_municipality END WHERE id IN (${ids.map(()=>"?").join(",")})`,[...args,...ids])}
  const [[summary]]=await db.query("SELECT COUNT(*) referencePoints FROM municipality_reference_points");
  console.log(JSON.stringify({sourceUrl,sourceUpdatedOn:"2024-12-30",municipalityPoints:Number(summary.referencePoints),communitiesWithReference:updates.length,communitiesTotal:communities.length,matchingMethod:"exact normalized department and municipality names with limited documented island/Capital aliases",mapPrecision:"municipality reference point; not POA site coordinates"}));
}finally{await db.end()}
