import { syncAnmMiningMetadata } from "@/src/lib/energy-anm";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";

const url = new URL(process.env.DATABASE_URL || "");
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!process.env.DATABASE_URL || !ca) throw new Error("DATABASE_URL y certificado TLS son obligatorios.");
const pool = mysql.createPool({
  host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password), database: url.pathname.slice(1), waitForConnections: true,
  connectionLimit: 2, ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" },
});
try {
  const result = await syncAnmMiningMetadata(true, pool);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "ANM_SYNC_FAILED");
  process.exitCode = 1;
} finally { await pool.end(); }
