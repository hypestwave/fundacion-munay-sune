import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { syncIdeamPrecipitation, type IdeamPrecipitationOptions } from "../src/lib/energy-ideam";

if (!process.env.DATABASE_URL || !(process.env.MYSQL_SSL_CA_PEM || process.env.MYSQL_SSL_CA_FILE)) {
  nextEnv.loadEnvConfig(process.cwd(), true);
}
const rawUrl = process.env.DATABASE_URL || "";
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!rawUrl || !ca) throw new Error("DATABASE_URL y certificado TLS son obligatorios.");
const url = new URL(rawUrl);

const args = process.argv.slice(2);
const option = (name: string) => {
  const prefix = `--${name}=`;
  const match = args.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
};
const from = option("from");
const to = option("to");
const daysOption = option("days");
const retentionOption = option("retention-days");

const options: IdeamPrecipitationOptions = {};
if (from || to) {
  if (!from || !to) throw new Error("Usa --from=YYYY-MM-DD y --to=YYYY-MM-DD juntos.");
  options.from = from;
  options.to = to;
} else {
  const days = daysOption == null ? 30 : Number(daysOption);
  if (!Number.isFinite(days) || days < 1 || days > 1095) throw new Error("--days debe estar entre 1 y 1095.");
  options.windowDays = Math.floor(days);
}
if (retentionOption != null) {
  const retention = Number(retentionOption);
  if (!Number.isFinite(retention) || retention < 0) throw new Error("--retention-days debe ser un número mayor o igual a 0.");
  options.retentionDays = Math.floor(retention);
}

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
  const result = await syncIdeamPrecipitation({ ...options, poolOverride: pool });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "IDEAM_PRECIPITATION_SYNC_FAILED");
  process.exitCode = 1;
} finally {
  await pool.end();
}
