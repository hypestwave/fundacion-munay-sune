"use client";
import { useEffect, useState } from "react";
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip as ChartTooltip, type ChartOptions } from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { Alert, Box, Card, CardContent, CardMedia, Chip, CircularProgress, Drawer, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import InfoOutlined from "@mui/icons-material/InfoOutlined";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, ChartTooltip, Legend);
type Item = { label: string; value: number };
type Metrics = { generatedAt: string; totals: { poas: number; relationships: number; communities: number; verifiedLocations: number }; sectors: Item[]; stages: Item[]; statuses: Item[]; departments: Item[] };
const palette = ["#285f4d", "#bb6845", "#78977e", "#d3a75e", "#577b9a", "#8b668d", "#a1a777", "#c78b80", "#648e8a", "#d0b98c"];
const options: ChartOptions<"bar"> = { responsive: true, maintainAspectRatio: false, indexAxis: "y", plugins: { legend: { display: false }, tooltip: { intersect: false } }, scales: { x: { beginAtZero: true, grid: { color: "#e8e8df" }, ticks: { precision: 0 } }, y: { grid: { display: false } } } };
const doughnutOptions: ChartOptions<"doughnut"> = { responsive: true, maintainAspectRatio: false, cutout: "66%", plugins: { legend: { position: "bottom", labels: { boxWidth: 12, padding: 14 } } } };

export function MetricsPanel() {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true); setError("");
    fetch("/api/observatorio/metrics", { cache: "no-store" }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "No se pudieron calcular las métricas."); return body as Metrics; }).then((body) => { if (active) setMetrics(body); }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "No se pudieron cargar las métricas."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open]);
  const bars = (items: Item[] = []) => ({ labels: items.map((item) => item.label), datasets: [{ data: items.map((item) => item.value), backgroundColor: items.map((_, index) => palette[index % palette.length]), borderRadius: 5, barThickness: 18 }] });
  const stages = (metrics?.stages || []).slice(0, 7);
  return <>
    <Tooltip title="Ver indicadores actualizados desde los registros POA"><IconButton onClick={() => setOpen(true)} aria-label="Abrir indicadores del Observatorio en DD. HH." color="primary"><InsightsRounded/></IconButton></Tooltip>
    <Drawer anchor="bottom" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { height: { xs: "88vh", md: "76vh" }, borderRadius: "18px 18px 0 0", px: { xs: 1.5, md: 3 }, pb: 2, overflowY: "auto" } } }}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", py: 1.4 }}><Box><Typography variant="overline" color="primary.main">Indicadores vivos</Typography><Typography variant="h5" sx={{ fontFamily: "Georgia,serif" }}>Lectura de los POAs</Typography></Box><Tooltip title="Cerrar indicadores"><IconButton onClick={() => setOpen(false)} aria-label="Cerrar indicadores"><CloseRounded/></IconButton></Tooltip></Stack>
      {loading && <Stack direction="row" spacing={1} sx={{ alignItems: "center", py: 3 }}><CircularProgress size={20}/><Typography variant="body2">Calculando desde la base de POAs…</Typography></Stack>}
      {error && <Alert severity="error">{error}</Alert>}
      {metrics && <><Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}><Chip color="primary" label={`${metrics.totals.poas.toLocaleString("es-CO")} POAs actuales`}/><Chip variant="outlined" label={`${metrics.totals.relationships.toLocaleString("es-CO")} relaciones POA–comunidad`}/><Chip variant="outlined" label={`${metrics.totals.communities.toLocaleString("es-CO")} comunidades`}/><Chip variant="outlined" label={`${metrics.totals.verifiedLocations.toLocaleString("es-CO")} coordenadas publicadas`}/><Tooltip title="Estas visualizaciones se calculan en cada apertura desde las tablas vigentes. Al volver a abrirlas, reflejan altas y cambios ETL ya aplicados."><Chip icon={<InfoOutlined/>} label={`Cálculo ${new Date(metrics.generatedAt).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}`}/></Tooltip></Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: 1.5 }}>
        <MetricChart image="/assets/biodiversidad.webp" title="POAs por sector" description="Registros vigentes, agrupados por sector." height={Math.max(250, metrics.sectors.length * 32)}><Bar data={bars(metrics.sectors)} options={options}/></MetricChart>
        <MetricChart image="/assets/comunidad.webp" title="Relaciones por etapa" description="Etapa informada en cada relación POA–comunidad." height={Math.max(250, stages.length * 32)}><Bar data={bars(stages)} options={options}/></MetricChart>
        <MetricChart image="/assets/rio.webp" title="Estados de procesos" description="Distribución de estados disponibles en los registros." height={310}><Doughnut data={{ labels: (metrics.statuses || []).map((item) => item.label), datasets: [{ data: (metrics.statuses || []).map((item) => item.value), backgroundColor: palette, borderColor: "#fffefa", borderWidth: 3 }] }} options={doughnutOptions}/></MetricChart>
        <MetricChart image="/assets/bosque.webp" title="Territorio relacionado" description="POAs vinculados a comunidades por departamento; un POA puede aparecer en varios departamentos." height={Math.max(250, metrics.departments.length * 32)}><Bar data={bars(metrics.departments)} options={options}/></MetricChart>
      </Box></>}
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>Los valores se agrupan desde los registros normalizados actuales. Las etapas sin dato se cuentan como “Sin etapa registrada”.</Typography>
    </Drawer>
  </>;
}

function MetricChart({ image, title, description, height, children }: { image: string; title: string; description: string; height: number; children: React.ReactNode }) {
  return <Card variant="outlined" sx={{ overflow: "hidden", borderRadius: 2.5 }}><CardMedia component="img" image={image} alt="" sx={{ height: 70, objectFit: "cover" }}/><CardContent><Typography variant="h6">{title}</Typography><Typography variant="caption" color="text.secondary">{description}</Typography><Box sx={{ height, mt: 1.5 }}>{children}</Box></CardContent></Card>;
}
