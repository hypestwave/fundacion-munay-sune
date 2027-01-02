"use client";

import { useEffect, useRef, useState } from "react";
import { CircleMarker, Tooltip } from "react-leaflet";

export type UpmeProjectPoint = {
  id: number;
  name: string;
  sector: string | null;
  technology: string | null;
  phase: string | null;
  department: string | null;
  municipality: string | null;
  latitude: number;
  longitude: number;
  locationPrecision: "PROJECT" | "MUNICIPALITY" | string | null;
  capacityMw: number | null;
  generationType: string | null;
  resource: string | null;
  externalId: string | null;
  registeredOn: string | null;
  constructionStartDate: string | null;
  operationDate: string | null;
  sourceUrl: string | null;
  sourceDate: string | null;
};

function projectColor(project: UpmeProjectPoint) {
  const text = `${project.generationType || ""} ${project.resource || ""} ${project.technology || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (text.includes("solar") || text.includes("fotovolta")) return "#e9b828";
  if (text.includes("eolic") || text.includes("viento")) return "#24b86a";
  if (text.includes("hidr") || text.includes("filo") || text.includes("agua")) return "#397aff";
  if (text.includes("term") || text.includes("carbon") || text.includes("gas") || text.includes("fuel")) return "#ff841c";
  if (text.includes("cogen")) return "#b6bac5";
  return "#9b7bd8";
}

function projectRadius(capacityMw: number | null) {
  if (capacityMw == null) return 5.5;
  if (capacityMw >= 100) return 8;
  if (capacityMw >= 30) return 7;
  if (capacityMw >= 10) return 6;
  return 5;
}

export function UpmeProjectsLayer({
  showProjects,
  allowApproximate,
  onStatus,
  onSelectProject,
}: {
  showProjects: boolean;
  allowApproximate: boolean;
  onStatus: (value: string) => void;
  onSelectProject: (project: UpmeProjectPoint) => void;
}) {
  const [projects, setProjects] = useState<UpmeProjectPoint[]>([]);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!showProjects) {
      controller.current?.abort();
      setProjects([]);
      onStatus("");
      return;
    }
    if (!allowApproximate) {
      controller.current?.abort();
      setProjects([]);
      onStatus("Los proyectos UPME usan referencia municipal; activa «Ubicaciones aproximadas» para verlos.");
      return;
    }

    controller.current?.abort();
    const requestController = new AbortController();
    controller.current = requestController;
    onStatus("Consultando proyectos UPME de generación…");
    fetch("/api/estudios/energia/proyectos-mapa", { signal: requestController.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo cargar la capa UPME.");
        return data;
      })
      .then((data) => {
        if (requestController.signal.aborted) return;
        const rows = (Array.isArray(data.projects) ? data.projects : []) as UpmeProjectPoint[];
        setProjects(rows.filter((project) => Number.isFinite(project.latitude) && Number.isFinite(project.longitude)));
        onStatus(
          `${rows.length.toLocaleString("es-CO")} proyectos UPME de generación con referencia municipal o propia · no son generación en tiempo real.`,
        );
      })
      .catch((error) => {
        if (requestController.signal.aborted) return;
        setProjects([]);
        onStatus(error instanceof Error ? error.message : "No se pudo cargar la capa UPME.");
      });

    return () => requestController.abort();
  }, [showProjects, allowApproximate, onStatus]);

  if (!showProjects || !allowApproximate) return null;

  return (
    <>
      {projects.map((project) => {
        const color = projectColor(project);
        const phase = (project.phase || "").toUpperCase();
        const planned = phase.includes("FASE 1") || phase.includes("FORMUL") || phase.includes("PREFACT");
        return (
          <CircleMarker
            key={`upme-${project.id}-${project.externalId || ""}`}
            center={[project.latitude, project.longitude]}
            radius={projectRadius(project.capacityMw)}
            pathOptions={{
              color: "#ffffff",
              weight: 1.4,
              dashArray: planned ? "4 3" : undefined,
              fillColor: color,
              fillOpacity: 0.9,
            }}
            eventHandlers={{ click: () => onSelectProject(project) }}
          >
            <Tooltip direction="top" offset={[0, -5]}>
              <span>
                <strong>{project.name}</strong>
                <br />
                Proyecto UPME · {project.phase || "Fase sin dato"}
                <br />
                {[project.technology, project.capacityMw != null ? `${project.capacityMw} MW` : null]
                  .filter(Boolean)
                  .join(" · ")}
                <br />
                {[project.department, project.municipality].filter(Boolean).join(" · ")}
                <br />
                <em>
                  {project.locationPrecision === "PROJECT"
                    ? "Coordenada del proyecto"
                    : "Referencia de cabecera municipal · punto aproximado"}
                </em>
              </span>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
}
