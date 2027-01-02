import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { gzipSync } from "node:zlib";

nextEnv.loadEnvConfig(process.cwd(), true);
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL_MISSING");
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? await readFile(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!ca) throw Error("MYSQL_SSL_CA_REQUIRED");
const url = new URL(process.env.DATABASE_URL);
const db = await mysql.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" }, connectTimeout: 20000, dateStrings: true });
const outDir = resolve(process.cwd(), "backups", "database");
const keyFile = resolve(process.env.MUNAY_BACKUP_KEY_FILE || resolve(process.cwd(), "..", "munay-sune-database-backup.key"));
await mkdir(outDir, { recursive: true });
let key;
try { key = Buffer.from((await readFile(keyFile, "utf8")).trim(), "hex"); }
catch (error) {
  if (error?.code !== "ENOENT") throw error;
  key = randomBytes(32);
  await mkdir(dirname(keyFile), { recursive: true });
  await writeFile(keyFile, key.toString("hex") + "\n", { flag: "wx", mode: 0o600 });
  console.log(`Backup encryption key saved outside the repository: ${keyFile}`);
}
if (key.length !== 32) throw Error("MUNAY_BACKUP_KEY_INVALID");

const quote = (name) => `\`${String(name).replaceAll("`", "``")}\``;
const replacer = (_key, value) => value && value.type === "Buffer" && Array.isArray(value.data) ? { $binary: Buffer.from(value.data).toString("base64") } : value;
try {
  const [tableRows] = await db.query("SELECT TABLE_NAME tableName FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME");
  const snapshot = { format: "munay-sune-mysql-backup-v1", createdAt: new Date().toISOString(), database: url.pathname.slice(1), tables: [] };
  for (const { tableName } of tableRows) {
    const table = quote(tableName);
    const [definition] = await db.query(`SHOW CREATE TABLE ${table}`);
    const [, fields] = await db.query(`SELECT * FROM ${table} LIMIT 0`);
    const columns = fields.map((field) => field.name);
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const [batch] = await db.query(`SELECT * FROM ${table} LIMIT 1000 OFFSET ${offset}`);
      rows.push(...batch);
      if (batch.length < 1000) break;
    }
    snapshot.tables.push({ name: tableName, createSql: definition[0]["Create Table"], columns, rowCount: rows.length, rows: rows.map((row) => columns.map((column) => row[column])) });
    console.log(`captured ${tableName}: ${rows.length} rows`);
  }
  const compressed = gzipSync(Buffer.from(JSON.stringify(snapshot, replacer)), { level: 9 });
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("MunaySune/mysql-backup/v1"));
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const artifact = Buffer.concat([Buffer.from("MSDBKP1\0"), iv, cipher.getAuthTag(), encrypted]);
  const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
  const file = resolve(outDir, `database-${stamp}.msdb.enc`);
  await writeFile(file, artifact, { flag: "wx" });
  const manifest = { format: "munay-sune-mysql-backup-manifest-v1", createdAt: snapshot.createdAt, database: snapshot.database, encryptedFile: basename(file), encryption: "AES-256-GCM over gzip JSON snapshot; key stored outside the Git repository", bytes: artifact.length, sha256: createHash("sha256").update(artifact).digest("hex"), tables: snapshot.tables.map(({ name, rowCount }) => ({ name, rowCount })) };
  await writeFile(file.replace(/\.msdb\.enc$/, ".manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ backup: basename(file), bytes: artifact.length, sha256: manifest.sha256, tableCount: manifest.tables.length, keyFile }, null, 2));
} finally { await db.end(); }
