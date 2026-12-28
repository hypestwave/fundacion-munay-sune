import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = path.join(root, "public", "documentos", "fuentes-oficiales");
const output = path.join(root, "public", "documentos", "biblioteca", "indice-local.json");
const stop = new Set("a al algo algunas algunos ante antes como con contra cual cuando de del desde donde durante e el ella ellas ellos en entre era erais eran eras eres es esa esas ese eso esos esta estaba estaban estado estas este esto estos fue fueron ha habia hacia han hasta hay la las le les lo los mas me mi mis mucha muchas mucho muchos muy no nos o os otra otras otro otros para pero poco por porque que quien se sean ser si sin sobre son su sus te tener tiene todo todos tras tu tus un una uno unos y ya".split(" "));
const metadata = {
  "senado-agenda-legislativa.pdf": { title: "Agenda legislativa del Senado · diciembre de 2026", kind: "Agenda", region: "Colombia", topics: ["agenda legislativa", "sesiones", "proyectos de ley"], sourceUrl: "https://www.senado.gov.co/index.php/documentos/senado-prensa/agenda-legislativa-actual/9811-agenda-legislativa-del-14-al-18-de-diciembre-de-2026/file" },
  "corte-boletin-marzo-2026.pdf": { title: "Boletín de jurisprudencia constitucional · marzo de 2026", kind: "Jurisprudencia", region: "Colombia", topics: ["tutela", "constitucionalidad", "jurisprudencia"], sourceUrl: "https://www.corteconstitucional.gov.co/relatoria/boletines/Boletin/Boletin-sentencias-de-tutela-y-constitucionalidad-marzo-2026.pdf" },
  "corte-boletines-jurisprudencia.pdf": { title: "Boletines de jurisprudencia constitucional", kind: "Jurisprudencia", region: "Colombia", topics: ["tutela", "constitucionalidad", "jurisprudencia"] },
  "ley-21-de-1991-convenio-169-oit.pdf": { title: "Ley 21 de 1991 · Convenio 169 de la OIT", kind: "Norma", region: "Colombia", topics: ["pueblos indígenas", "consulta previa", "convenio 169"], sourceUrl: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=37032" },
  "ley-70-de-1993.pdf": { title: "Ley 70 de 1993 · comunidades negras", kind: "Norma", region: "Colombia", topics: ["derechos étnicos", "territorio"], sourceUrl: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=7388" },
  "mininterior-procedimiento-consulta-previa.pdf": { title: "Procedimiento de consulta previa", kind: "Guía institucional", region: "Colombia", topics: ["consulta previa", "procedimiento", "participación"], sourceUrl: "https://www.mininterior.gov.co/wp-content/uploads/2026/10/pd-procedimiento-de-consulta-previa-y-la-determinacion-de-su-procedencia-y-oportunidad_-ok-gaa-dij.pdf" },
  "akubadaura-oncpli-boletin-1.pdf": { title: "Boletín de consulta previa · n.º 1", kind: "Boletín", region: "Colombia", topics: ["consulta previa", "derechos étnicos"] },
  "akubadaura-oncpli-boletin-2.pdf": { title: "Boletín de consulta previa · n.º 2", kind: "Boletín", region: "Colombia", topics: ["consulta previa", "derechos étnicos"] },
  "akubadaura-oncpli-boletin-3.pdf": { title: "Boletín de consulta previa · n.º 3", kind: "Boletín", region: "Colombia", topics: ["consulta previa", "derechos étnicos"] },
  "akubadaura-reporte-puerto-guzman.pdf": { title: "Reporte territorial · Puerto Guzmán", kind: "Reporte", region: "Puerto Guzmán, Putumayo", topics: ["consulta previa", "procesos", "territorio"] },
  "akubadaura-reporte-legislatura-2024-2025.pdf": { title: "Balance legislativo · legislatura 2024–2025", kind: "Reporte legislativo", region: "Colombia", topics: ["proyectos de ley", "temas legislativos", "derechos étnicos"] },
  "akubadaura-reporte-territorio-wayuu.pdf": { title: "Reporte territorial · pueblo Wayuu", kind: "Reporte territorial", region: "La Guajira", people: "Wayuu", topics: ["consulta previa", "territorio", "violencia"] },
  "akubadaura-reporte-pueblo-embera.pdf": { title: "Reporte de consulta previa · pueblo Emberá", kind: "Reporte territorial", region: "Colombia", people: "Emberá", topics: ["consulta previa", "territorio", "participación"] },
};
const normalize = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const documents = [];
const termPages = Object.create(null);

for (const file of fs.readdirSync(directory).filter((name) => name.toLowerCase().endsWith(".pdf")).sort()) {
  const info = metadata[file] || { title: file.replace(/\.pdf$/i, "").replace(/[-_]/g, " "), kind: "Documento", region: "Colombia", topics: [] };
  const document = { id: file, title: info.title, kind: info.kind, region: info.region, people: info.people || null, topics: info.topics, localUrl: `/documentos/fuentes-oficiales/${encodeURIComponent(file)}`, sourceUrl: info.sourceUrl || null, pageCount: 0, searchablePages: 0 };
  try {
    const data = new Uint8Array(fs.readFileSync(path.join(directory, file)));
    const pdf = await pdfjs.getDocument({ data, useSystemFonts: true, isEvalSupported: false }).promise;
    document.pageCount = pdf.numPages;
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
      const words = new Set(normalize(pageText).match(/[a-z0-9]{3,}/g) || []);
      const indexed = [...words].filter((word) => !stop.has(word));
      if (indexed.length) document.searchablePages++;
      for (const word of indexed) {
        if (!termPages[word]) termPages[word] = Object.create(null);
        if (!termPages[word][file]) termPages[word][file] = [];
        termPages[word][file].push(pageNo);
      }
      page.cleanup();
    }
    await pdf.destroy();
  } catch (error) {
    document.indexError = error instanceof Error ? error.message.slice(0, 180) : "No se pudo extraer texto del PDF.";
  }
  documents.push({ ...document, id: file });
  console.log(`${file}: ${document.searchablePages}/${document.pageCount} páginas con texto`);
}

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), documents: documents.map((document) => ({ ...document, file: document.id })), termPages }, null, 2));
console.log(`Índice de términos y páginas guardado: ${documents.length} documentos, ${Object.keys(termPages).length} términos.`);
