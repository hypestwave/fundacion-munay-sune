import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

if (!process.env.DATABASE_URL) nextEnv.loadEnvConfig(process.cwd(), true);
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL_MISSING");
const url = new URL(process.env.DATABASE_URL);
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!ca) throw Error("MYSQL_SSL_CA_REQUIRED");
const db = await mysql.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" }, connectTimeout: 20000 });
const exists = async (table) => {
  const [rows] = await db.execute("SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? LIMIT 1", [table]);
  return rows.length > 0;
};
let trackingTable = await exists("fms_schema_migrations") ? "fms_schema_migrations" : "schema_migrations";
if (!await exists(trackingTable)) {
  await db.query("CREATE TABLE IF NOT EXISTS schema_migrations(version VARCHAR(64) PRIMARY KEY,applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  trackingTable = "schema_migrations";
}
const quote = (name) => `\`${name}\``;
try {
  const files = readdirSync(resolve("migrations")).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
  for (const file of files) {
    const version = file.replace(/\.sql$/i, "");
    const [seen] = await db.execute(`SELECT version FROM ${quote(trackingTable)} WHERE version=?`, [version]);
    if (seen.length) { console.log(`${version} ya estaba aplicada`); continue; }
    const sql = readFileSync(resolve("migrations", file), "utf8");
    if (version === "0022_prefix_fms_owned_tables") {
      if (!await exists("fms_schema_migrations")) {
        const fmsNames = ["fms_audit_logs", "fms_auth_sessions", "fms_catalog_source_links", "fms_communities", "fms_community_media", "fms_community_reference_locations", "fms_contact_inquiries", "fms_energy_environment_observations", "fms_energy_studies_projects", "fms_energy_xm_snapshots", "fms_etl_stage_rows", "fms_import_runs", "fms_legislative_agenda", "fms_municipality_reference_points", "fms_norms", "fms_observatory_metric_snapshots", "fms_observatory_monthly_reports", "fms_observatory_sources", "fms_poa_communities", "fms_poa_geometries", "fms_poa_interaction_logs", "fms_poa_stage_events", "fms_poas", "fms_project_locations", "fms_publications", "fms_source_documents", "fms_source_records", "fms_source_sync_runs", "fms_users"];
        const existingTargets = [];
        for (const name of fmsNames) if (await exists(name)) existingTargets.push(name);
        if (existingTargets.length) throw Error(`FMS_PREFIX_TARGETS_ALREADY_EXIST:${existingTargets.join(",")}`);
        await db.query(sql.trim().replace(/;\s*$/, ""));
      }
      trackingTable = "fms_schema_migrations";
      const requiredTargets = ["fms_schema_migrations", "fms_poas", "fms_communities", "fms_poa_communities", "fms_municipality_reference_points", "fms_community_reference_locations"];
      for (const name of requiredTargets) if (!await exists(name)) throw Error(`FMS_PREFIX_MIGRATION_INCOMPLETE:${name}`);
    } else {
      const statements = sql.split(/;\s*(?:\r?\n|$)/).map((statement) => statement.trim()).filter(Boolean);
      for (const statement of statements) {
        try { await db.query(statement); }
        catch (error) {
          if (error?.code === "ER_DUP_FIELDNAME" && /^ALTER\s+TABLE[\s\S]+\bADD\s+(?:COLUMN\s+)?/i.test(statement)) {
            console.warn(`${version}: columna ya existente; se omite el ADD duplicado`);
            continue;
          }
          if (error?.code === "ER_DUP_KEYNAME" && /^ALTER\s+TABLE[\s\S]+\bADD\s+(?:UNIQUE\s+)?(?:INDEX|KEY)\b/i.test(statement)) {
            console.warn(`${version}: índice ya existente; se omite el ADD duplicado`);
            continue;
          }
          throw error;
        }
      }
    }
    await db.execute(`INSERT INTO ${quote(trackingTable)}(version) VALUES(?)`, [version]);
    console.log(`${version} aplicada`);
  }
  const sourceUrl = "https://www.mininterior.gov.co/wp-content/uploads/2026/10/pd-procedimiento-de-consulta-previa-y-la-determinacion-de-su-procedencia-y-oportunidad_-ok-gaa-dij.pdf";
  await db.execute("INSERT INTO fms_norms(title,kind,jurisdiction,category,authority,summary,source_url,status) SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM fms_norms WHERE source_url=?)", ["Proyecto de decreto de procedimiento de consulta previa y determinación de su procedencia y oportunidad", "Proyecto de decreto", "Colombia", "Consulta previa", "Ministerio del Interior", "Documento de proyecto identificado como PROYECTO DE DECRETO NÚMERO DE 2026. Se registra como borrador aportado; el número, fecha y vigencia deben verificarse antes de tratarlo como norma vigente.", sourceUrl, "Borrador 2026 · vigencia por verificar", sourceUrl]);
} finally { await db.end(); }
