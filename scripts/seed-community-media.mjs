import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import {readFileSync} from "node:fs";
const{loadEnvConfig}=nextEnv;loadEnvConfig(process.cwd(),true);
const url=new URL(process.env.DATABASE_URL||"");
const ca=process.env.MYSQL_SSL_CA_PEM||(process.env.MYSQL_SSL_CA_FILE?readFileSync(process.env.MYSQL_SSL_CA_FILE,"utf8"):"");
if(!ca)throw Error("MYSQL_SSL_CA_REQUIRED");
const db=await mysql.createConnection({host:url.hostname,port:+(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1),ssl:{ca,rejectUnauthorized:true,minVersion:"TLSv1.2"},connectTimeout:20000});
try{
  const [result]=await db.execute(`INSERT INTO fms_community_media(community_id,description,image_url,image_credit,image_source_url,is_published)
    SELECT c.id,
      CONCAT('Registro territorial de ',c.name,'. Identidad reportada: ',COALESCE(NULLIF(c.people,''),NULLIF(c.ethnic_group,''),'sin dato'),'. Referencia administrativa: ',COALESCE(NULLIF(c.municipality,''),'municipio no reportado'),', ',COALESCE(NULLIF(c.department,''),'departamento no reportado'),'. La etapa que aparece en la ficha se toma del vínculo con el POA y no equivale por sí sola a una conclusión de afectación.'),
      CASE WHEN UPPER(CONCAT(COALESCE(c.people,''),' ',COALESCE(c.ethnic_group,''))) LIKE '%EMBERA%' THEN '/assets/communities/embera-village.jpg' ELSE '/assets/comunidad.webp' END,
      CASE WHEN UPPER(CONCAT(COALESCE(c.people,''),' ',COALESCE(c.ethnic_group,''))) LIKE '%EMBERA%' THEN 'Mauricio Agudelo · CC BY-SA 3.0 · Wikimedia Commons' ELSE 'Fundación Munay Sune · archivo institucional' END,
      CASE WHEN UPPER(CONCAT(COALESCE(c.people,''),' ',COALESCE(c.ethnic_group,''))) LIKE '%EMBERA%' THEN 'https://commons.wikimedia.org/wiki/File:Embera.JPG' ELSE NULL END,
      1
    FROM fms_communities c WHERE EXISTS(SELECT 1 FROM fms_poa_communities pc WHERE pc.community_id=c.id)
    ON DUPLICATE KEY UPDATE description=VALUES(description),image_url=VALUES(image_url),image_credit=VALUES(image_credit),image_source_url=VALUES(image_source_url),is_published=1`);
  const [counts]=await db.query("SELECT COUNT(*) total,SUM(image_source_url IS NOT NULL) licensed FROM fms_community_media WHERE is_published=1");
  console.log(JSON.stringify({affectedRows:result.affectedRows,...counts[0]},null,2));
}finally{await db.end()}
