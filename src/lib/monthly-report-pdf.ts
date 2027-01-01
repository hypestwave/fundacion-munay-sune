type Snapshot = { date?: string; metrics?: Record<string, number> };
type MonthlyReport = {
  month: string;
  asOf?: string;
  baselineDate?: string;
  snapshotDays?: number;
  changes?: Record<string, number>;
  snapshots?: Snapshot[];
  latest?: Record<string, number>;
  stages?: { label?: string; value?: number }[];
  territories?: { label?: string; value?: number }[];
  coverage?: { title?: string; sourceKey?: string; records?: number; documents?: number; status?: string; lastSync?: string }[];
  methodology?: string;
};

const fmt = (value: unknown) => Number(value || 0).toLocaleString("es-CO");
const printable = (value: unknown) => String(value ?? "Sin dato").normalize("NFC").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[\u2022\u25cf]/g, "-").replace(/[^\x20-\xFF]/g, "?");
const pdfText = (value: unknown) => printable(value).replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");

/** Creates a small, printable, multi-page monthly report directly from its saved data snapshot. */
export function createMonthlyReportPdf(report: MonthlyReport): Buffer {
  const pages: string[][] = [];
  let lines: string[] = [];
  const push = (value = "") => {
    if (lines.length >= 43) { pages.push(lines); lines = []; }
    lines.push(printable(value));
  };
  push("FUNDACION MUNAY SUNE  |  OBSERVATORIO EN DD. HH.");
  push(`INFORME MENSUAL DE SEGUIMIENTO  |  ${report.month}`);
  push(`Corte del informe: ${report.asOf || "Sin dato"}     Corte inicial: ${report.baselineDate || "Sin dato"}`);
  push(`Dias con corte registrado: ${fmt(report.snapshotDays)}`);
  push("");
  push("CONSULTA PREVIA LIBRE E INFORMADA");
  push("El Observatorio Munay Sune reune indicadores y fuentes para el seguimiento del derecho a la consulta previa libre e informada de los pueblos indigenas e informa sobre afectaciones y jurisprudencia al respecto.");
  push("");
  push("INDICADORES DEL CORTE MAS RECIENTE");
  const metricLabels: Record<string, string> = { poas: "Proyectos, obras y actividades", relationships: "Vinculos POA-comunidad", communities: "Comunidades relacionadas", norms: "Normas indexadas", agenda: "Registros de agenda", publications: "Publicaciones", documents: "Documentos archivados", metadataRecords: "Registros fuente archivados", pendingNormalization: "Pendientes de normalizacion" };
  for (const [key, label] of Object.entries(metricLabels)) push(`${label}: ${fmt(report.latest?.[key])}  |  cambio desde el primer corte: ${report.changes?.[key] === undefined ? "Sin comparacion" : `${report.changes[key] > 0 ? "+" : ""}${fmt(report.changes[key])}`}`);
  push("");
  push("ETAPAS Y ACTUACIONES DOCUMENTADAS EN EL MES");
  if (!report.stages?.length) push("No hay eventos de etapa fechados en el periodo.");
  else for (const row of report.stages) push(`${row.label || "Sin etapa"}: ${fmt(row.value)}`);
  push("");
  push("DISTRIBUCION TERRITORIAL DE EVENTOS");
  if (!report.territories?.length) push("No hay eventos territoriales fechados en el periodo.");
  else for (const row of report.territories) push(`${row.label || "Sin departamento"}: ${fmt(row.value)} POAs distintos`);
  push("");
  push("COBERTURA DE FUENTES AL CORTE");
  for (const source of report.coverage || []) push(`${source.title || source.sourceKey || "Fuente"}: ${fmt(source.records)} registros; ${fmt(source.documents)} documentos; estado ${source.status || "Sin dato"}; ultima sincronizacion ${source.lastSync || "Sin dato"}`);
  push("");
  push("SEGUIMIENTO CRONOLOGICO");
  for (const snapshot of report.snapshots || []) push(`${snapshot.date || "Fecha no disponible"}: ${fmt(snapshot.metrics?.poas)} POAs; ${fmt(snapshot.metrics?.relationships)} vinculos; ${fmt(snapshot.metrics?.norms)} normas; ${fmt(snapshot.metrics?.agenda)} registros de agenda.`);
  push("");
  push("METODOLOGIA Y ALCANCE");
  push(report.methodology || "Los conteos resumen los registros disponibles y sus fechas declaradas.");
  push("La coincidencia territorial o documental no demuestra por si misma una afectacion, una relacion causal ni el cumplimiento del derecho a consulta. Consulte las fuentes enlazadas en el sistema antes de citar o interpretar un registro.");
  push("");
  push(`Generado desde el corte mensual archivado del Observatorio en DD. HH. Munay Sune. Fecha de emision: ${new Date().toISOString()}.`);
  if (lines.length || pages.length === 0) pages.push(lines);

  const objects: string[] = ["", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
  const pageIds: number[] = [];
  for (const pageLines of pages) {
    const pageId = objects.length + 1; const contentId = pageId + 1; pageIds.push(pageId);
    const commands = ["0.957 0.949 0.914 rg 0 0 595 842 re f", "0.129 0.290 0.239 rg 0 756 595 86 re f", "BT /F1 10 Tf 1 1 1 rg 42 808 Td (FUNDACION MUNAY SUNE) Tj ET", "BT /F1 8 Tf 0.88 0.91 0.84 rg 42 789 Td (Observatorio en DD. HH. | Informe mensual de consulta previa) Tj ET"];
    let y = 729;
    for (let index = 0; index < pageLines.length; index++) {
      const line = pageLines[index];
      if (!line) { y -= 8; continue; }
      const heading = /^(CONSULTA PREVIA|INDICADORES|ETAPAS Y|DISTRIBUCION|COBERTURA|SEGUIMIENTO|METODOLOGIA)/.test(line);
      const text = line.length > 110 ? `${line.slice(0, 107)}...` : line;
      commands.push(`BT /F1 ${heading ? 9 : 8} Tf ${heading ? "0.129 0.290 0.239" : "0.16 0.19 0.16"} rg 42 ${y} Td (${pdfText(text)}) Tj ET`);
      y -= heading ? 19 : 14;
      if (y < 53 && index < pageLines.length - 1) {
        commands.push("0.82 0.84 0.79 RG 42 38 m 553 38 l S");
        break;
      }
    }
    commands.push("0.82 0.84 0.79 RG 42 38 m 553 38 l S");
    commands.push(`BT /F1 8 Tf 0.33 0.40 0.35 rg 42 24 Td (Munay Sune | Corte ${pdfText(report.month)} | Pagina ${pageIds.length}) Tj ET`);
    const stream = commands.join("\n");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
  }
  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  let output = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output, "latin1")); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(output, "latin1");
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(output, "latin1");
}
