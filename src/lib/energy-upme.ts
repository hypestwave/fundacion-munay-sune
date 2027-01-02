import * as XLSX from "xlsx";
import { createHash } from "node:crypto";
import { getPool } from "@/src/lib/db";

const REGISTRY_URL = "https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/";
const SOURCE_KEY = "UPME_GENERACION";
const MONTHS: Record<string, number> = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
type ProjectRow = {
  code: string; name: string; regulatoryFramework: string | null; registeredOn: string | null;
  phase: string; generationType: string | null; resource: string | null; technology: string;
  capacityMw: number | null; department: string; municipality: string; constructionStartDate: string | null;
  operationDate: string | null; validUntil: string | null; validityReason: string | null;
};

function text(value: unknown) { return value == null ? "" : String(value).replace(/\s+/g, " ").trim(); }
function dateValue(value: unknown): string | null {
  if (typeof value === "number" && value > 0) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed?.y && parsed?.m && parsed?.d) return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
  }
  const raw = text(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.valueOf()) ? null : parsed.toISOString().slice(0, 10);
}
function reportCut(sheet: XLSX.WorkSheet): string | null {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null });
  const heading = rows.slice(0, 4).flat().map(text).join(" ").toLowerCase();
  const match = heading.match(/corte\s+a\s+(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i);
  if (!match) return null;
  const month = MONTHS[match[2].normalize("NFD").replace(/[\u0300-\u036f]/g, "")];
  return month ? `${match[3]}-${String(month).padStart(2, "0")}-${String(Number(match[1])).padStart(2, "0")}` : null;
}
function parseWorkbook(bytes: Buffer) {
  const workbook = XLSX.read(bytes, { type: "buffer", cellDates: false });
  const sheetName = workbook.SheetNames.find((name) => /informe/i.test(name)) || workbook.SheetNames[0];
  if (!sheetName) throw new Error("UPME_WORKBOOK_SHEET_MISSING");
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null });
  const headerIndex = rows.findIndex((row) => row.some((cell) => text(cell).toLowerCase() === "código del proyecto"));
  if (headerIndex < 0) throw new Error("UPME_WORKBOOK_HEADER_MISSING");
  const headers = rows[headerIndex].map((cell) => text(cell).toLowerCase());
  const find = (term: string) => headers.findIndex((header) => header.includes(term));
  const columns = {
    code: find("código del proyecto"), regulation: find("marco normativo"), registered: find("fecha de registro"),
    name: find("nombre del proyecto"), phase: find("fase de registro"), generation: find("tipo de generación"),
    resource: find("recurso"), technology: find("tecnología"), capacity: find("capacidad"), department: find("departamento"),
    municipality: find("municipio"), construction: find("fecha de inicio de construcción"), operation: find("fecha de entrada en operación"),
    valid: find("fecha de fin de validez"), reason: find("causal de finalización"),
  };
  if (Object.values(columns).some((index) => index < 0)) throw new Error("UPME_WORKBOOK_COLUMNS_CHANGED");
  const rowsByCode = new Map<string, ProjectRow>();
  for (const row of rows.slice(headerIndex + 1)) {
    const code = text(row[columns.code]);
    const name = text(row[columns.name]);
    if (!code || !name) continue;
    const numericCapacity = Number(row[columns.capacity]);
    rowsByCode.set(code, {
      code, name, regulatoryFramework: text(row[columns.regulation]) || null,
      registeredOn: dateValue(row[columns.registered]), phase: text(row[columns.phase]) || "Sin fase reportada",
      generationType: text(row[columns.generation]) || null, resource: text(row[columns.resource]) || null,
      technology: text(row[columns.technology]) || text(row[columns.resource]) || text(row[columns.generation]) || "Sin dato",
      capacityMw: Number.isFinite(numericCapacity) ? numericCapacity : null,
      department: text(row[columns.department]) || "Sin dato", municipality: text(row[columns.municipality]) || "Sin dato",
      constructionStartDate: dateValue(row[columns.construction]), operationDate: dateValue(row[columns.operation]),
      validUntil: dateValue(row[columns.valid]), validityReason: text(row[columns.reason]) || null,
    });
  }
  return { sourceDate: reportCut(sheet), projects: [...rowsByCode.values()] };
}

export async function syncUpmeGenerationProjects() {
  const pageResponse = await fetch(REGISTRY_URL, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!pageResponse.ok) throw new Error(`UPME_PAGE_HTTP_${pageResponse.status}`);
  const html = await pageResponse.text();
  const links = [...html.matchAll(/href=["']([^"']+\.xlsx(?:\?[^"']*)?)["']/gi)]
    .map((match) => match[1].replace(/&amp;/g, "&"))
    .filter((url) => /Informe_registros_activos_de_proyectos_generacion_electrica_/i.test(url))
    .map((url) => new URL(url, REGISTRY_URL).toString());
  if (!links.length) throw new Error("UPME_XLSX_LINK_MISSING");
  const sourceUrl = links[0];
  const fileResponse = await fetch(sourceUrl, { headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, signal: AbortSignal.timeout(25000), cache: "no-store" });
  if (!fileResponse.ok) throw new Error(`UPME_XLSX_HTTP_${fileResponse.status}`);
  const bytes = Buffer.from(await fileResponse.arrayBuffer());
  if (bytes.length > 20_000_000) throw new Error("UPME_XLSX_TOO_LARGE");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { sourceDate, projects } = parseWorkbook(bytes);
  if (!sourceDate) throw new Error("UPME_REPORT_CUT_MISSING");
  if (!projects.length) throw new Error("UPME_WORKBOOK_EMPTY");
  const pool = getPool();
  const [previous]: any = await pool.execute("SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? AND status='SUCCEEDED' LIMIT 1", [SOURCE_KEY, sha256]);
  if (previous.length) return { sourceDate, sourceUrl, sha256, imported: 0, unchanged: true, fileSize: bytes.length };
  const [run]: any = await pool.execute("INSERT INTO fms_energy_source_sync_runs(source_key,source_url,source_date,source_sha256,file_size_bytes,status) VALUES(?,?,?,?,?,'RUNNING') ON DUPLICATE KEY UPDATE source_url=VALUES(source_url),source_date=VALUES(source_date),file_size_bytes=VALUES(file_size_bytes),status='RUNNING',message=NULL,started_at=CURRENT_TIMESTAMP,finished_at=NULL", [SOURCE_KEY, sourceUrl, sourceDate, sha256, bytes.length]);
  const [runRow]: any = await pool.execute("SELECT id FROM fms_energy_source_sync_runs WHERE source_key=? AND source_sha256=? LIMIT 1", [SOURCE_KEY, sha256]);
  const runId = runRow[0]?.id || run.insertId;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const project of projects) {
      await connection.execute(
        "INSERT INTO fms_energy_studies_projects(name,sector,technology,phase,department,municipality,capacity_mw,source_url,source_date,source_key,external_id,generation_type,resource,registered_on,construction_start_date,operation_date,valid_until,regulatory_framework,validity_reason,source_sha256) VALUES(?,'Generación eléctrica',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),technology=VALUES(technology),phase=VALUES(phase),department=VALUES(department),municipality=VALUES(municipality),capacity_mw=VALUES(capacity_mw),source_url=VALUES(source_url),source_date=VALUES(source_date),generation_type=VALUES(generation_type),resource=VALUES(resource),registered_on=VALUES(registered_on),construction_start_date=VALUES(construction_start_date),operation_date=VALUES(operation_date),valid_until=VALUES(valid_until),regulatory_framework=VALUES(regulatory_framework),validity_reason=VALUES(validity_reason),source_sha256=VALUES(source_sha256)",
        [project.name,project.technology,project.phase,project.department,project.municipality,project.capacityMw,sourceUrl,sourceDate,SOURCE_KEY,project.code,project.generationType,project.resource,project.registeredOn,project.constructionStartDate,project.operationDate,project.validUntil,project.regulatoryFramework,project.validityReason,sha256]);
    }
    await connection.execute("UPDATE fms_energy_source_sync_runs SET imported_rows=?,status='SUCCEEDED',message=NULL,finished_at=CURRENT_TIMESTAMP WHERE id=?", [projects.length, runId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    await pool.execute("UPDATE fms_energy_source_sync_runs SET status='FAILED',message=?,finished_at=CURRENT_TIMESTAMP WHERE id=?", [String(error).slice(0, 480), runId]);
    throw error;
  } finally { connection.release(); }
  return { sourceDate, sourceUrl, sha256, imported: projects.length, unchanged: false, fileSize: bytes.length };
}
