import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";

nextEnv.loadEnvConfig(process.cwd(), true);
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL_MISSING");
const url = new URL(process.env.DATABASE_URL);
const ca = process.env.MYSQL_SSL_CA_PEM || (process.env.MYSQL_SSL_CA_FILE ? readFileSync(process.env.MYSQL_SSL_CA_FILE, "utf8") : "");
if (!ca) throw Error("MYSQL_SSL_CA_REQUIRED");
const sourceUrl = "https://www.datos.gov.co/Mapas-Nacionales/DIVIPOLA-C-digos-cabeceras-Centros-poblados/xaxy-8nri";
const datasetCutoff = "2024-12-30";
const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim().replace(/\s+/g, " ");
const coordinate = (value) => {
  let text = String(value || "").trim();
  if ((text.match(/,/g) || []).length > 1) { const parts = text.split(","); text = `${parts.shift()}.${parts.join("")}`; }
  else text = text.replace(",", ".");
  return Number(text);
};

const aliases = new Map([
  ["BOGOTA|BOGOTA", "BOGOTA D C|BOGOTA D C"], ["BOGOTA D C|BOGOTA", "BOGOTA D C|BOGOTA D C"],
  ["BOGOTA D C|BOGOTA DC", "BOGOTA D C|BOGOTA D C"], ["BOGOTA|BOGOTA DC", "BOGOTA D C|BOGOTA D C"],
  ["BOLIVAR|CARTAGENA", "BOLIVAR|CARTAGENA DE INDIAS"], ["NARINO|TUMACO", "NARINO|SAN ANDRES DE TUMACO"],
  ["SUCRE|TOLU VIEJO", "SUCRE|TOLUVIEJO"], ["CAUCA|PATIA EL BORDO", "CAUCA|PATIA"],
  ["ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES", "SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES"],
  ["ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA", "SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA"],
  ["SAN ANDRES Y PROVIDENCIA|SAN ANDRES", "SAN ANDRES PROVIDENCIA Y SANTA CATALINA|SAN ANDRES"],
  ["SAN ANDRES Y PROVIDENCIA|PROVIDENCIA", "SAN ANDRES PROVIDENCIA Y SANTA CATALINA|PROVIDENCIA"],
]);

const db = await mysql.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), ssl: { ca, rejectUnauthorized: true, minVersion: "TLSv1.2" }, connectTimeout: 20000, dateStrings: true });
let downloaded = false;
try {
    const query = new URLSearchParams({ "$limit": "10000", "$order": "codigo_municipio,codigo_centro_poblado" });
  try {
    const response = await fetch(`https://www.datos.gov.co/resource/xaxy-8nri.json?${query}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error(`DIVIPOLA_HEADQUARTERS_DOWNLOAD_${response.status}`);
    const raw = await response.json();
    const sourcePoints = raw.filter((row) => row.tipo_centro_poblado === "CM").map((row) => ({ code: String(row.codigo_municipio || "").padStart(5, "0"), department: row.nombre_departamento || "", municipality: row.nombre_municipio || "", latitude: coordinate(row.latitud), longitude: coordinate(row.longitud) })).filter((row) => /^\d{5}$/.test(row.code) && Number.isFinite(row.latitude) && Number.isFinite(row.longitude) && row.latitude >= -5 && row.latitude <= 14 && row.longitude >= -84 && row.longitude <= -66);
    const populatedCenters = raw.filter((row) => row.tipo_centro_poblado === "CP").map((row) => ({ department: row.nombre_departamento || "", name: row.nombre_centro_poblado || "", latitude: coordinate(row.latitud), longitude: coordinate(row.longitud) })).filter((row) => row.name && Number.isFinite(row.latitude) && Number.isFinite(row.longitude) && row.latitude >= -5 && row.latitude <= 14 && row.longitude >= -84 && row.longitude <= -66);
    if (sourcePoints.length < 1000) throw Error(`DIVIPOLA_HEADQUARTERS_INCOMPLETE_${sourcePoints.length}`);
    for (let offset = 0; offset < sourcePoints.length; offset += 150) {
      const batch = sourcePoints.slice(offset, offset + 150);
      const values = batch.map(() => "(?,?,?,?,?,?,?)").join(",");
      const args = batch.flatMap((point) => [point.code, point.department, point.municipality, point.latitude, point.longitude, sourceUrl, datasetCutoff]);
      await db.execute(`INSERT INTO fms_municipality_reference_points(dane_municipality,department,municipality,latitude,longitude,source_url,source_updated_on) VALUES ${values} ON DUPLICATE KEY UPDATE department=VALUES(department),municipality=VALUES(municipality),latitude=VALUES(latitude),longitude=VALUES(longitude),source_url=VALUES(source_url),source_updated_on=VALUES(source_updated_on)`, args);
    }
    const centerCounts = new Map();
    for (const center of populatedCenters) {
      const key = `${normalize(center.department)}|${normalize(center.name)}`;
      centerCounts.set(key, (centerCounts.get(key) || 0) + 1);
    }
    globalThis.__munayPopulatedCenters = populatedCenters.filter((center) => centerCounts.get(`${normalize(center.department)}|${normalize(center.name)}`) === 1);
    downloaded = true;
  } catch (error) {
    console.warn(`DIVIPOLA download unavailable; reusing owned local reference table: ${error.message}`);
  }

  const [points] = await db.query("SELECT dane_municipality code,department,municipality,latitude,longitude,source_url sourceUrl FROM fms_municipality_reference_points");
  if (points.length < 1000) throw Error(`DIVIPOLA_LOCAL_REFERENCE_INCOMPLETE_${points.length}`);
  const pointByName = new Map(points.map((point) => [`${normalize(point.department)}|${normalize(point.municipality)}`, String(point.code)]));
  const codesByMunicipality = new Map();
  for (const point of points) { const name = normalize(point.municipality); const codes = codesByMunicipality.get(name) || new Set(); codes.add(String(point.code)); codesByMunicipality.set(name, codes); }
  const uniqueMunicipalityCode = new Map([...codesByMunicipality].filter(([, codes]) => codes.size === 1).map(([name, codes]) => [name, [...codes][0]]));
  const [communities] = await db.query("SELECT id,department,municipality FROM fms_communities WHERE municipality IS NOT NULL AND municipality<>''");
  const updates = [];
  const centerUpdates = [];
  const centerByName = new Map((globalThis.__munayPopulatedCenters || []).map((center) => [`${normalize(center.department)}|${normalize(center.name)}`, center]));
  for (const community of communities) {
    const key = `${normalize(community.department)}|${normalize(community.municipality)}`;
    const code = pointByName.get(aliases.get(key) || key) || uniqueMunicipalityCode.get(normalize(community.municipality));
    if (code) updates.push([Number(community.id), code]);
    else {
      const center = centerByName.get(key);
      if (center) centerUpdates.push({ communityId: Number(community.id), ...center });
    }
  }
  for (let offset = 0; offset < updates.length; offset += 150) {
    const batch = updates.slice(offset, offset + 150); const cases = batch.map(() => "WHEN ? THEN ?").join(" "); const ids = batch.map(([id]) => id);
    await db.execute(`UPDATE fms_communities SET dane_municipality=CASE id ${cases} ELSE dane_municipality END WHERE id IN (${ids.map(() => "?").join(",")})`, [...batch.flat(), ...ids]);
  }
  for (let offset = 0; offset < centerUpdates.length; offset += 150) {
    const batch = centerUpdates.slice(offset, offset + 150);
    const values = batch.map(() => "(?,?,?,?,?,?,?)").join(",");
    const args = batch.flatMap((center) => [center.communityId, center.latitude, center.longitude, "POPULATED_CENTER", center.name, sourceUrl, datasetCutoff]);
    await db.execute(`INSERT INTO fms_community_reference_locations(community_id,latitude,longitude,precision_level,place_label,source_url,source_updated_on) VALUES ${values} ON DUPLICATE KEY UPDATE latitude=VALUES(latitude),longitude=VALUES(longitude),precision_level=VALUES(precision_level),place_label=VALUES(place_label),source_url=VALUES(source_url),source_updated_on=VALUES(source_updated_on)`, args);
  }
  const [counts] = await db.query("SELECT COUNT(*) total_points FROM fms_municipality_reference_points");
  const [mapped] = await db.query("SELECT COUNT(*) communities FROM fms_communities WHERE dane_municipality IS NOT NULL");
  const [coverage] = await db.query("SELECT COUNT(DISTINCT p.id) poas,COUNT(DISTINCT CONCAT(p.id,'|',c.dane_municipality)) poaMunicipalities FROM fms_poas p JOIN fms_poa_communities pc ON pc.poa_id=p.id JOIN fms_communities c ON c.id=pc.community_id JOIN fms_municipality_reference_points m ON m.dane_municipality=c.dane_municipality");
  const [centerCoverage] = await db.query("SELECT COUNT(DISTINCT p.id) poas,COUNT(DISTINCT CONCAT(p.id,'|',l.community_id)) poaCommunityCenters FROM fms_poas p JOIN fms_poa_communities pc ON pc.poa_id=p.id JOIN fms_community_reference_locations l ON l.community_id=pc.community_id");
  const [totalCoverage] = await db.query("SELECT COUNT(*) total,COUNT(DISTINCT CASE WHEN EXISTS(SELECT 1 FROM fms_poa_communities pc JOIN fms_communities c ON c.id=pc.community_id LEFT JOIN fms_municipality_reference_points m ON m.dane_municipality=c.dane_municipality LEFT JOIN fms_community_reference_locations l ON l.community_id=c.id WHERE pc.poa_id=p.id AND (m.dane_municipality IS NOT NULL OR l.community_id IS NOT NULL)) THEN p.id END) located FROM fms_poas p");
  const [unmatched] = await db.query("SELECT department,municipality,COUNT(*) communityRows FROM fms_communities WHERE dane_municipality IS NULL AND municipality IS NOT NULL AND municipality<>'' GROUP BY department,municipality ORDER BY communityRows DESC LIMIT 40");
  console.log(JSON.stringify({ source: sourceUrl, datasetCutoff, downloaded, fetchedAt: new Date().toISOString(), municipalHeadquartersImported: downloaded ? points.length : 0, referencePointsTotal: Number(counts[0].total_points), communitiesMatchedThisRun: updates.length, communitiesWithMunicipalityCode: Number(mapped[0].communities), communitiesMatchedToNamedPopulatedCenterThisRun: centerUpdates.length, distinctPoasWithMunicipalHeadquarters: Number(coverage[0].poas), poaMunicipalityPoints: Number(coverage[0].poaMunicipalities), distinctPoasWithNamedPopulatedCenter: Number(centerCoverage[0].poas), poaCommunityCenterPoints: Number(centerCoverage[0].poaCommunityCenters), totalPoas: Number(totalCoverage[0].total), poasWithReferenceCoordinate: Number(totalCoverage[0].located), poasWithoutMunicipalityOrNamedCenter: Number(totalCoverage[0].total) - Number(totalCoverage[0].located), unmatchedMunicipalities: unmatched, matching: "exact department and municipality; cross-department fallback only when unique nationally; otherwise exact department and named populated-center match when unique", precision: "DANE DIVIPOLA CM municipal headquarters or CP populated-center reference; verified project coordinates take precedence", touchedTables: ["fms_municipality_reference_points", "fms_community_reference_locations", "fms_communities"] }, null, 2));
} finally { await db.end(); }
