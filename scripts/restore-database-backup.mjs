import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { createDecipheriv, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

nextEnv.loadEnvConfig(process.cwd(), true);
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL_MISSING");
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? await readFile(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!ca) throw Error("MYSQL_SSL_CA_REQUIRED");
const backupPath = resolve(process.argv[2] || "");
const keyPath = resolve(process.env.MUNAY_BACKUP_KEY_FILE || resolve(process.cwd(), "..", "munay-sune-database-backup.key"));
if (!process.argv[2]) throw Error("BACKUP_FILE_REQUIRED");
const artifact = await readFile(backupPath);
if (artifact.subarray(0, 8).toString("latin1") !== "MSDBKP1\0") throw Error("BACKUP_FORMAT_INVALID");
const key = Buffer.from((await readFile(keyPath, "utf8")).trim(), "hex");
if (key.length !== 32) throw Error("MUNAY_BACKUP_KEY_INVALID");
const iv = artifact.subarray(8, 20); const tag = artifact.subarray(20, 36); const decipher = createDecipheriv("aes-256-gcm", key, iv);
decipher.setAAD(Buffer.from("MunaySune/mysql-backup/v1")); decipher.setAuthTag(tag);
const raw = gunzipSync(Buffer.concat([decipher.update(artifact.subarray(36)), decipher.final()]));
const revive = (_key, value) => value && typeof value === "object" && typeof value.$binary === "string" ? Buffer.from(value.$binary, "base64") : value;
const snapshot = JSON.parse(raw.toString("utf8"), revive);
if (snapshot.format !== "munay-sune-mysql-backup-v1") throw Error("BACKUP_FORMAT_UNSUPPORTED");
if (process.argv.includes("--verify-only")) {
  console.log(JSON.stringify({ verified: true, createdAt: snapshot.createdAt, database: snapshot.database, tableCount: snapshot.tables.length, rows: snapshot.tables.reduce((total, table) => total + table.rowCount, 0), sha256: createHash("sha256").update(artifact).digest("hex") }, null, 2));
  process.exit(0);
}
const url = new URL(process.env.DATABASE_URL);
const db = await mysql.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" }, connectTimeout: 20000, dateStrings: true });
const quote = (name) => `\`${String(name).replaceAll("`", "``")}\``;
try {
  const [[existing]] = await db.query("SELECT COUNT(*) count FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
  if (Number(existing.count) > 0) {
    for (const table of snapshot.tables) {
      const [[count]] = await db.query(`SELECT COUNT(*) count FROM ${quote(table.name)}`);
      if (Number(count.count) > 0) throw Error(`RESTORE_REFUSED_NONEMPTY_TABLE:${table.name}`);
    }
  }
  await db.query("SET FOREIGN_KEY_CHECKS=0");
  for (const table of snapshot.tables) {
    await db.query(table.createSql.replace(/^CREATE TABLE\s+/i, "CREATE TABLE IF NOT EXISTS "));
    for (let offset = 0; offset < table.rows.length; offset += 250) {
      const batch = table.rows.slice(offset, offset + 250);
      const tuple = `(${table.columns.map(() => "?").join(",")})`;
      await db.execute(`INSERT INTO ${quote(table.name)} (${table.columns.map(quote).join(",")}) VALUES ${batch.map(() => tuple).join(",")}`, batch.flat());
    }
    console.log(`restored ${table.name}: ${table.rowCount} rows`);
  }
  await db.query("SET FOREIGN_KEY_CHECKS=1");
  console.log(JSON.stringify({ restored: true, createdAt: snapshot.createdAt, database: url.pathname.slice(1), sha256: createHash("sha256").update(artifact).digest("hex") }));
} finally { await db.end(); }
