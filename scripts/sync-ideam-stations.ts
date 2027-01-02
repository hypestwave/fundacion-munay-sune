import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { syncIdeamStations } from "../src/lib/energy-ideam";

if (!process.env.DATABASE_URL || !(process.env.MYSQL_SSL_CA_PEM || process.env.MYSQL_SSL_CA_FILE)) {
  nextEnv.loadEnvConfig(process.cwd(), true);
}
const rawUrl = process.env.DATABASE_URL || "";
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!rawUrl || !ca) throw new Error("DATABASE_URL y certificado TLS son obligatorios.");
const url = new URL(rawUrl);
const pool = mysql.createPool({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  waitForConnections: true,
  connectionLimit: 2,
  ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" },
});
try {
  const result = await syncIdeamStations(true, pool);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "IDEAM_STATION_SYNC_FAILED");
  process.exitCode = 1;
} finally {
  await pool.end();
}
