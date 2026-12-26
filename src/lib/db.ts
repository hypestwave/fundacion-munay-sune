import mysql, { type Pool } from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import { readFileSync } from "node:fs";
import * as schema from "./schema";

declare global { var munayPool: Pool | undefined; var munayDb: MySql2Database<typeof schema> | undefined; }
function options(){
 const raw=process.env.DATABASE_URL; if(!raw)throw new Error("DATABASE_URL_MISSING");
 const url=new URL(raw);const ca=process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE,"utf8") : undefined);
 if(!ca)throw new Error("MYSQL_SSL_CA_REQUIRED");
 return {host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.replace(/^\//,""),waitForConnections:true,connectionLimit:1,maxIdle:0,idleTimeout:1000,queueLimit:100,enableKeepAlive:false,connectTimeout:12000,dateStrings:true,ssl:{ca,rejectUnauthorized:true,minVersion:"TLSv1.2" as const}};
}
export function getPool():Pool{if(!global.munayPool)global.munayPool=mysql.createPool(options());return global.munayPool;}
export function getDb(){if(!global.munayDb)global.munayDb=drizzle(getPool(),{schema,mode:"default"});return global.munayDb;}
