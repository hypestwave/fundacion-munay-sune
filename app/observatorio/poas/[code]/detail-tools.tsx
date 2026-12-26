"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, FormControlLabel, IconButton, InputLabel, MenuItem, Select, Stack, Switch, TextField, Tooltip, Typography,
} from "@mui/material";
import AddLocationAltRounded from "@mui/icons-material/AddLocationAltRounded";
import EditNoteRounded from "@mui/icons-material/EditNoteRounded";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import type { DrawGeometry, PointLocation, PublicGeometry } from "./geometry-map";

const GeometryMap = dynamic(() => import("./geometry-map").then((module) => module.GeometryMap), { ssr: false, loading: () => <Box sx={{ height: 380, display: "grid", placeItems: "center", bgcolor: "#e9eee8" }}><CircularProgress/></Box> });
type Community = { id: number; name: string };
type Log = { id: number; kind: string; occurredOn: string; title: string; summary: string; sourceUrl: string | null; visibility: "INTERNAL" | "PUBLIC"; community: string | null; createdAt: string };
const logKinds = [{ value: "REUNION", label: "Reunión" }, { value: "INTERCAMBIO", label: "Intercambio con comunidad" }, { value: "VISITA", label: "Visita territorial" }, { value: "SEGUIMIENTO", label: "Seguimiento" }, { value: "ACUERDO", label: "Acuerdo" }, { value: "OTRO", label: "Otro" }];
const today = () => new Date().toLocaleDateString("en-CA");

export function PoaDetailTools({ code, communities, locations, role }: { code: string; communities: Community[]; locations: PointLocation[]; role: string }) {
  const canPublish = role === "ADMIN";
  const [logs, setLogs] = useState<Log[]>([]);
  const [areas, setAreas] = useState<PublicGeometry[]>([]);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("INTERCAMBIO");
  const [occurredOn, setOccurredOn] = useState(today());
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [communityId, setCommunityId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [publicLog, setPublicLog] = useState(false);
  const [geometryLabel, setGeometryLabel] = useState("");
  const [precisionNote, setPrecisionNote] = useState("");
  const [geometryCommunity, setGeometryCommunity] = useState("");
  const [geometrySource, setGeometrySource] = useState("");
  const [publicGeometry, setPublicGeometry] = useState(false);
  const [draft, setDraft] = useState<DrawGeometry | null>(null);

  const refresh = useCallback(async () => {
    const [logResponse, geometryResponse] = await Promise.all([
      fetch(`/api/observatorio/poas/${encodeURIComponent(code)}/bitacora`, { cache: "no-store" }),
      fetch(`/api/observatorio/poas/${encodeURIComponent(code)}/geometrias`, { cache: "no-store" }),
    ]);
    const [logBody, geometryBody] = await Promise.all([logResponse.json(), geometryResponse.json()]);
    if (!logResponse.ok) throw new Error(logBody.error || "No se pudo cargar la bitácora.");
    if (!geometryResponse.ok) throw new Error(geometryBody.error || "No se pudieron cargar las áreas.");
    setLogs(logBody.rows); setAreas(geometryBody.rows);
  }, [code]);
  useEffect(() => { let active = true; refresh().catch((e) => { if (active) setError(e instanceof Error ? e.message : "No se pudo cargar la bitácora."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [refresh]);

  async function submitLog(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/observatorio/poas/${encodeURIComponent(code)}/bitacora`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, occurredOn, title, summary, communityId: communityId || null, sourceUrl, visibility: publicLog ? "PUBLIC" : "INTERNAL" }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || "No se pudo guardar la interacción.");
      await refresh(); setLogOpen(false); setTitle(""); setSummary(""); setSourceUrl(""); setCommunityId(""); setPublicLog(false); setMessage("La interacción quedó registrada con su fecha y procedencia.");
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar la interacción."); }
    finally { setBusy(false); }
  }
  async function submitGeometry(event: React.FormEvent) {
    event.preventDefault(); if (!draft || !draft.coordinates.length) { setError("Dibuja un polígono o rectángulo en el mapa antes de guardar."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/observatorio/poas/${encodeURIComponent(code)}/geometrias`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: geometryLabel, precisionNote, geometry: draft, communityId: geometryCommunity || null, sourceUrl: geometrySource, visibility: publicGeometry ? "PUBLIC" : "INTERNAL" }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || "No se pudo guardar el área.");
      await refresh(); setAreaOpen(false); setDraft(null); setGeometryLabel(""); setPrecisionNote(""); setGeometrySource(""); setGeometryCommunity(""); setPublicGeometry(false); setMessage("El área quedó registrada con su nivel de precisión y fuente.");
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar el área."); }
    finally { setBusy(false); }
  }

  return <Box sx={{ mt: 3 }}>
    {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}{message && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setMessage("")}>{message}</Alert>}
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mb: 1.2 }}><Box><Typography variant="h6" sx={{ fontFamily: "Georgia,serif" }}>Bitácora de intercambio</Typography><Typography variant="caption" color="text.secondary">Registros con fecha, comunidad vinculada y procedencia.</Typography></Box><Button variant="outlined" startIcon={<EditNoteRounded/>} onClick={() => setLogOpen(true)}>Añadir interacción</Button></Stack>
    {loading ? <CircularProgress size={20}/> : logs.length ? <Stack spacing={1}>{logs.map((log) => <Card key={log.id} variant="outlined"><CardContent sx={{ p: "14px!important" }}><Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 1 }}><Box><Stack direction="row" spacing={.8} sx={{ alignItems: "center", flexWrap: "wrap" }}><Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{log.title}</Typography><Chip size="small" label={log.visibility === "PUBLIC" ? "Pública" : "Interna"} color={log.visibility === "PUBLIC" ? "success" : "default"} variant="outlined"/></Stack><Typography variant="caption" color="text.secondary">{new Date(`${log.occurredOn}T12:00:00`).toLocaleDateString("es-CO", { dateStyle: "medium" })} · {logKinds.find((item) => item.value === log.kind)?.label || log.kind}{log.community ? ` · ${log.community}` : ""}</Typography><Typography variant="body2" sx={{ mt: .7, whiteSpace: "pre-wrap" }}>{log.summary}</Typography></Box>{log.sourceUrl && <Tooltip title="Abrir fuente o acta"><IconButton component="a" href={log.sourceUrl} target="_blank" rel="noreferrer" aria-label="Abrir fuente"><OpenInNewRounded/></IconButton></Tooltip>}</Stack></CardContent></Card>)}</Stack> : <Alert severity="info">Todavía no se han registrado interacciones en la bitácora.</Alert>}

    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mt: 3, mb: 1.2 }}><Box><Typography variant="h6" sx={{ fontFamily: "Georgia,serif" }}>Áreas y delimitaciones</Typography><Typography variant="caption" color="text.secondary">Geometrías dibujadas con fuente y precisión declaradas.</Typography></Box><Button variant="outlined" startIcon={<AddLocationAltRounded/>} onClick={() => setAreaOpen(true)}>Dibujar área</Button></Stack>
    {areas.length ? <Stack spacing={1}>{areas.map((area) => <Card key={area.id} variant="outlined"><CardContent sx={{ p: "14px!important" }}><Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}><Box><Typography variant="subtitle2">{area.label}</Typography><Typography variant="caption" color="text.secondary">{area.geometryType} · {area.precisionNote}{area.community ? ` · ${area.community}` : ""} · {area.visibility === "PUBLIC" ? "Publicada" : "Interna"}</Typography></Box>{area.sourceUrl && <Tooltip title="Consultar fuente del polígono"><IconButton component="a" href={area.sourceUrl} target="_blank" rel="noreferrer" aria-label="Consultar fuente del polígono"><OpenInNewRounded/></IconButton></Tooltip>}</Stack></CardContent></Card>)}</Stack> : <Alert severity="info">No hay polígonos registrados para esta ficha.</Alert>}

    <Dialog open={logOpen} onClose={() => !busy && setLogOpen(false)} fullWidth maxWidth="sm"><Box component="form" onSubmit={submitLog}><DialogTitle sx={{ fontFamily: "Georgia,serif" }}>Nueva interacción de bitácora</DialogTitle><DialogContent><Stack spacing={1.5} sx={{ pt: .5 }}><FormControl fullWidth size="small"><InputLabel>Tipo de interacción</InputLabel><Select label="Tipo de interacción" value={kind} onChange={(event) => setKind(event.target.value)}>{logKinds.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}</Select></FormControl><TextField required type="date" label="Fecha" slotProps={{ inputLabel: { shrink: true } }} value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)}/><TextField required label="Título breve" value={title} onChange={(event) => setTitle(event.target.value)} slotProps={{ htmlInput: { maxLength: 220 } }}/><FormControl fullWidth size="small"><InputLabel>Comunidad</InputLabel><Select label="Comunidad" value={communityId} onChange={(event) => setCommunityId(event.target.value)}><MenuItem value="">Sin comunidad específica</MenuItem>{communities.map((community) => <MenuItem key={community.id} value={community.id}>{community.name}</MenuItem>)}</Select></FormControl><TextField required multiline minRows={3} label="Resumen de la interacción" value={summary} onChange={(event) => setSummary(event.target.value)} helperText="Registra acuerdos y hechos pertinentes. No incluyas datos personales sensibles." slotProps={{ htmlInput: { maxLength: 5000 } }}/><TextField label="Enlace a acta o fuente" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://…"/>{canPublish && <FormControlLabel control={<Switch checked={publicLog} onChange={(event) => setPublicLog(event.target.checked)}/>} label={<Stack direction="row" spacing={.6} sx={{ alignItems: "center" }}><Typography variant="body2">Visible públicamente</Typography><Tooltip title="Solo publica resúmenes revisados y autorizados por el equipo."><InfoOutlined fontSize="small"/></Tooltip></Stack>}/>}</Stack></DialogContent><DialogActions><Button onClick={() => setLogOpen(false)} disabled={busy}>Cancelar</Button><Button type="submit" variant="contained" disabled={busy}>{busy ? "Guardando…" : "Guardar registro"}</Button></DialogActions></Box></Dialog>

    <Dialog open={areaOpen} onClose={() => !busy && setAreaOpen(false)} fullWidth maxWidth="xl"><Box component="form" onSubmit={submitGeometry}><DialogTitle sx={{ fontFamily: "Georgia,serif" }}>Dibujar una delimitación</DialogTitle><DialogContent><Alert severity="info" sx={{ mb: 1.5 }}>Usa el control de polígono o rectángulo en el mapa. El área se guarda como interna hasta que administración la revise; registra fuente y precisión para publicarla.</Alert><Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1.1fr) minmax(280px,.9fr)" }, gap: 1.5 }}><Box sx={{ height: { xs: 350, md: 500 }, overflow: "hidden", borderRadius: 2, border: "1px solid #d8ddd1" }}><GeometryMap locations={locations} areas={areas.filter((area) => area.visibility === "PUBLIC")} onDraw={setDraft}/></Box><Stack spacing={1.2}><TextField required label="Nombre del área" value={geometryLabel} onChange={(event) => setGeometryLabel(event.target.value)}/><FormControl fullWidth size="small"><InputLabel>Comunidad vinculada</InputLabel><Select label="Comunidad vinculada" value={geometryCommunity} onChange={(event) => setGeometryCommunity(event.target.value)}><MenuItem value="">Sin comunidad específica</MenuItem>{communities.map((community) => <MenuItem key={community.id} value={community.id}>{community.name}</MenuItem>)}</Select></FormControl><TextField required label="Nivel de precisión" value={precisionNote} onChange={(event) => setPrecisionNote(event.target.value)} placeholder="Ej. polígono de referencia comunitaria"/><TextField label="Fuente del límite" value={geometrySource} onChange={(event) => setGeometrySource(event.target.value)} placeholder="https://…"/>{canPublish && <FormControlLabel control={<Switch checked={publicGeometry} onChange={(event) => setPublicGeometry(event.target.checked)}/>} label="Publicar en la ficha"/>}<Chip color={draft?.coordinates?.length ? "success" : "default"} label={draft?.coordinates?.length ? "Área dibujada · lista para guardar" : "Dibuja un polígono para continuar"}/><Typography variant="caption" color="text.secondary">Las coordenadas GeoJSON usan orden longitud, latitud. Solo administración puede publicar una geometría y debe registrar su fuente.</Typography></Stack></Box></DialogContent><DialogActions><Button onClick={() => setAreaOpen(false)} disabled={busy}>Cancelar</Button><Button type="submit" variant="contained" disabled={busy||!draft?.coordinates?.length}>{busy ? "Guardando…" : "Guardar delimitación"}</Button></DialogActions></Box></Dialog>
  </Box>;
}
