"use client";

import Link from "next/link";
import styles from "./atlas.module.css";
import type { AtlasPlant } from "@/src/lib/energy-atlas";
import type { UpmeProjectPoint } from "./upme-projects-layer";

function formatDate(value: string | null) {
  if (!value) return null;
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : value;
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const stopWords = new Set([
  "CENTRAL", "HIDROELECTRICA", "HIDROELECTRICO", "PROYECTO", "PARQUE", "PLANTA", "GENERACION", "ENERGIA",
  "ELECTRICA", "ELECTRICO", "SOLAR", "FOTOVOLTAICO", "FOTOVOLTAICA", "EOLICO", "EOLICA", "NUEVA", "NUEVO",
  "LOS", "LAS", "DEL", "DE", "LA", "EL", "Y", "SAS", "ESP", "SA", "ES", "CON", "PARA", "POR", "MW", "KW",
  "FASE", "ETAPA", "UNIDAD", "GRUPO", "GENERADOR", "GENERADORA", "EMPRESA", "SERVICIOS", "ENERGETICA",
]);

function nameTokens(value: string) {
  return new Set(normalizeText(value).split(" ").filter((token) => token.length > 2 && !stopWords.has(token)));
}

type RelatedPlant = { plant: AtlasPlant; score: number; reason: string };

function findRelatedPlants(project: UpmeProjectPoint, plants: AtlasPlant[]): RelatedPlant[] {
  const projectName = normalizeText(project.name);
  const projectTokens = nameTokens(project.name);
  if (!projectTokens.size) return [];
  const matches: RelatedPlant[] = [];

  for (const plant of plants) {
    const plantName = normalizeText(plant.name);
    const plantTokens = nameTokens(plant.name);
    if (!plantName || !plantTokens.size) continue;

    let score = 0;
    let reason = "";
    if (projectName === plantName) {
      score = 100;
      reason = "Nombre idéntico";
    } else if (projectName.includes(plantName) && plantTokens.size >= 1) {
      score = 88 + Math.min(8, plantTokens.size * 2);
      reason = "El nombre de la planta aparece dentro del proyecto";
    } else {
      const shared = [...plantTokens].filter((token) => projectTokens.has(token));
      const containment = shared.length / plantTokens.size;
      const union = new Set([...projectTokens, ...plantTokens]).size;
      const jaccard = shared.length / Math.max(1, union);
      if (shared.length >= 1 && containment >= 0.8) {
        score = 72 + shared.length * 4;
        reason = "Coincidencia de nombre";
      } else if (shared.length >= 2 && jaccard >= 0.42) {
        score = 64 + Math.round(jaccard * 20);
        reason = "Coincidencia parcial de nombre";
      }
    }
    if (score >= 68) matches.push({ plant, score: Math.min(99, score), reason });
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}

type HourlySeries = { hours: (number | null)[] };

function resourceKind(project: UpmeProjectPoint): AtlasPlant["kind"] {
  const text = `${project.generationType || ""} ${project.resource || ""} ${project.technology || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (text.includes("solar") || text.includes("fotovolta")) return "solar";
  if (text.includes("eolic") || text.includes("viento")) return "eolica";
  if (text.includes("hidr") || text.includes("filo") || text.includes("agua") || text.includes("embalse")) return "agua";
  if (text.includes("cogen")) return "cogeneracion";
  if (text.includes("term") || text.includes("carbon") || text.includes("gas") || text.includes("fuel") || text.includes("combust")) return "termica";
  return "otra";
}

function GenerationBars({ series, hour }: { series: HourlySeries; hour: number }) {
  const values = series.hours;
  const peak = Math.max(1, ...values.filter((value): value is number => value != null));
  if (!values.some((value) => value != null)) return <p>Sin serie horaria en el corte cargado.</p>;
  return (
    <div style={{ display: "flex", gap: 1, alignItems: "flex-end", height: 44, margin: "8px 0 4px" }} aria-label="Generación horaria de la planta">
      {values.map((value, index) => (
        <span
          key={index}
          title={`${index}:00 · ${value == null ? "sin dato" : `${Math.round(value * 10) / 10} MW`}`}
          style={{
            flex: 1,
            minWidth: 1,
            height: value == null ? "8%" : `${Math.max(10, (value / peak) * 100)}%`,
            background: index === hour ? "#9fe3d0" : "#5f9485",
            opacity: value == null ? 0.22 : index === hour ? 1 : 0.72,
            borderRadius: 1,
          }}
        />
      ))}
    </div>
  );
}

export function UpmeProjectDetail({
  project,
  plants,
  hour,
  dateLabel,
  onSelectPlant,
}: {
  project: UpmeProjectPoint;
  plants: AtlasPlant[];
  hour: number;
  dateLabel: string;
  onSelectPlant?: (plant: AtlasPlant) => void;
}) {
  const related = findRelatedPlants(project, plants);
  const kind = resourceKind(project);
  const kindLabel: Record<AtlasPlant["kind"], string> = {
    agua: "hidráulica",
    termica: "térmica",
    solar: "solar",
    eolica: "eólica",
    cogeneracion: "cogeneración",
    otra: "otra",
  };
  const resourcePlants = plants.filter((plant) => plant.kind === kind);
  const aggregateHours = Array.from({ length: 24 }, (_, index) => {
    const values = resourcePlants
      .map((plant) => plant.hours[index])
      .filter((value): value is number => value != null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  });
  const aggregateCurrent = aggregateHours[hour];
  const aggregateObserved = aggregateHours.filter((value): value is number => value != null);
  const aggregateAverage = aggregateObserved.length
    ? aggregateObserved.reduce((sum, value) => sum + value, 0) / aggregateObserved.length
    : null;
  const aggregatePeak = aggregateObserved.length ? Math.max(...aggregateObserved) : null;
  const row = (label: string, value: string | number | null | undefined) => {
    if (value == null || String(value).trim() === "") return null;
    return (
      <div className={styles.detailRow} key={label}>
        <span>{label}</span>
        <b>{value}</b>
      </div>
    );
  };

  const locationNote =
    project.locationPrecision === "PROJECT"
      ? "Coordenada reportada o depurada para el proyecto."
      : "El punto usa la cabecera municipal como referencia territorial; no representa el sitio exacto de obras, subestación o parque.";

  return (
    <>
      <h2 style={{ fontSize: 16, margin: "4px 0 2px" }}>{project.name}</h2>
      <p style={{ marginTop: 0 }}>
        {[project.phase, project.technology].filter(Boolean).join(" · ") || "Proyecto de generación eléctrica"}
      </p>

      {row("Código UPME", project.externalId)}
      {row("Capacidad", project.capacityMw == null ? null : `${project.capacityMw.toLocaleString("es-CO")} MW`)}
      {row("Tipo de generación", project.generationType)}
      {row("Recurso", project.resource)}
      {row("Tecnología", project.technology)}
      {row("Fase", project.phase)}
      {row("Departamento", project.department)}
      {row("Municipio", project.municipality)}
      {row("Registrado", formatDate(project.registeredOn))}
      {row("Inicio de construcción", formatDate(project.constructionStartDate))}
      {row("Entrada en operación", formatDate(project.operationDate))}
      {row("Corte de la fuente", formatDate(project.sourceDate))}

      <h3>Generación vigente en el atlas XM/SIMEM</h3>
      {dateLabel && <p style={{ fontSize: 12, marginTop: 0 }}>Corte del atlas: {dateLabel} · {String(hour).padStart(2, "0")}:00 Bogotá.</p>}
      {related.length ? related.map(({ plant, score, reason }) => {
        const current = plant.hours[hour];
        const observed = plant.hours.filter((value): value is number => value != null);
        const average = observed.length ? observed.reduce((sum, value) => sum + value, 0) / observed.length : null;
        const peak = observed.length ? Math.max(...observed) : null;
        return (
          <div key={plant.code} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 10, margin: "8px 0" }}>
            <strong>{plant.name}</strong>
            <p style={{ margin: "2px 0", fontSize: 12 }}>{plant.code} · {reason} · coincidencia {score}/100</p>
            <GenerationBars series={plant} hour={hour}/>
            <div className={styles.detailRow}><span>Hora seleccionada</span><b>{current == null ? "Sin dato" : `${Math.round(current * 10) / 10} MW`}</b></div>
            <div className={styles.detailRow}><span>Media diaria</span><b>{average == null ? "Sin dato" : `${Math.round(average * 10) / 10} MW`}</b></div>
            <div className={styles.detailRow}><span>Máximo diario</span><b>{peak == null ? "Sin dato" : `${Math.round(peak * 10) / 10} MW`}</b></div>
            {onSelectPlant && <button type="button" onClick={()=>onSelectPlant(plant)} style={{ marginTop: 8, padding: "5px 9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", cursor: "pointer" }}>Ver ficha horaria de la planta</button>}
          </div>
        );
      }) : (
        <p>No se encontró una planta operando homónima en el corte XM/SIMEM. Esto puede ocurrir porque el proyecto sigue en fase de registro/construcción, porque entrará en operación después del corte, o porque XM/SIMEM lo identifica con un nombre o código distinto.</p>
      )}
      <p style={{ fontSize: 12 }}>La coincidencia se calcula solo por similitud de nombres; debe confirmarse con el código del agente o la planta antes de usarla como relación oficial.</p>

      <h3>Contexto vigente del recurso · generación {kindLabel[kind]}</h3>
      <p style={{ fontSize: 12, marginTop: 0 }}>
        Agregado de {resourcePlants.length.toLocaleString("es-CO")} plantas XM/SIMEM clasificadas como {kindLabel[kind]} en el corte cargado. No es la producción del proyecto UPME.
      </p>
      <GenerationBars series={{ hours: aggregateHours }} hour={hour}/>
      <div className={styles.detailRow}><span>Generación del recurso a las {String(hour).padStart(2, "0")}:00</span><b>{aggregateCurrent == null ? "Sin dato" : `${Math.round(aggregateCurrent).toLocaleString("es-CO")} MW`}</b></div>
      <div className={styles.detailRow}><span>Media diaria del recurso</span><b>{aggregateAverage == null ? "Sin dato" : `${Math.round(aggregateAverage).toLocaleString("es-CO")} MW`}</b></div>
      <div className={styles.detailRow}><span>Máximo diario del recurso</span><b>{aggregatePeak == null ? "Sin dato" : `${Math.round(aggregatePeak).toLocaleString("es-CO")} MW`}</b></div>

      <p>
        <strong>Cómo leer este punto.</strong> {locationNote}
      </p>
      <p>
        Este registro del <strong>Registro de Proyectos de Generación de la UPME</strong> describe una iniciativa o
        proyecto en seguimiento; <strong>no equivale a generación actual</strong>, ni a una planta del despacho XM.
      </p>
      <p>
        La fase, capacidad y fechas pueden cambiar en el corte mensual publicado por UPME. La capa conserva la fuente,
        el hash del libro y la fecha de corte en el módulo de fichas técnicas.
      </p>
      <p>
        {project.sourceUrl ? (
          <a href={project.sourceUrl} target="_blank" rel="noreferrer">
            UPME · fuente del registro
          </a>
        ) : (
          <a
            href="https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/"
            target="_blank"
            rel="noreferrer"
          >
            UPME · Registro de Proyectos de Generación
          </a>
        )}
      </p>
      <p>
        <Link href="/estudios/minero-energeticos/fichas">Ver fichas técnicas y ambientales →</Link>
      </p>
    </>
  );
}
