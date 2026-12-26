"use client";
import { useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardActionArea, CardContent, CardMedia, Chip, CircularProgress, Divider,
  IconButton, InputAdornment, List, ListItem, ListItemText, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import SearchRounded from "@mui/icons-material/SearchRounded";
import SyncRounded from "@mui/icons-material/SyncRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import DownloadDoneRounded from "@mui/icons-material/DownloadDoneRounded";
import StorageRounded from "@mui/icons-material/StorageRounded";

type Source = { id: number; sourceKey: string; title: string; publisher: string; category: string; connector: "SOCRATA" | "DOCUMENTAL"; datasetId: string | null; sourceUrl: string; apiUrl: string | null; updateFrequency: string; licenseLabel: string | null; lastSyncAt: string | null; lastSyncStatus: string; lastSyncCount: number; backfillOffset: number; backfillComplete: boolean; lastError: string | null; localCount: number; documentCount: number };
type CatalogItem = { datasetId: string; title: string; description: string; publisher: string; category: string; sourceUrl: string; updatedAt: string | null; license: string; columns: string[] };
type StoredRow = { externalKey: string; payload: Record<string, unknown>; sourceUpdatedAt: string | null; fetchedAt: string };
type StoredDocument = { id:number; title:string; originalUrl:string; byteSize:number; sha256:string; fetchedAt:string };
type PageData = { sources: Source[]; catalog: CatalogItem[] };

const art = ["/assets/comunidad.webp", "/assets/biodiversidad.webp", "/assets/rio.webp", "/assets/bosque.webp"];
const fmtDate = (value: string | null) => value ? new Date(value).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }) : "Sin captura";

export default function SourcesPage() {
  const [data, setData] = useState<PageData>({ sources: [], catalog: [] });
  const [search, setSearch] = useState("");
  const [localSearch, setLocalSearch] = useState("");
  const [selected, setSelected] = useState<Source | null>(null);
  const [records, setRecords] = useState<StoredRow[]>([]);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<number | string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(q = "") {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/sources${q ? `?q=${encodeURIComponent(q)}` : ""}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo abrir el índice de fuentes.");
      setData(body);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo abrir el índice de fuentes."); }
    finally { setLoading(false); setSearching(false); }
  }
  useEffect(() => { void load(); }, []);

  async function searchCatalog(event: React.FormEvent) {
    event.preventDefault(); setSearching(true); await load(search.trim());
  }
  async function register(item: CatalogItem) {
    setBusy(item.datasetId); setError(""); setMessage("");
    try {
      const response = await fetch("/api/sources", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(item) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo añadir la fuente.");
      setMessage(`Fuente agregada al índice: ${body.title}`); await load(search.trim());
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo añadir la fuente."); }
    finally { setBusy(null); }
  }
  async function sync(source: Source) {
    setBusy(source.id); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/sources/${source.id}/sync`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo capturar la fuente.");
      setMessage(`${source.title}: ${body.received} registros recibidos; ${body.inserted} nuevos y ${body.updated} actualizados. ${body.details}`);
      await load(search.trim());
      if (source.connector === "DOCUMENTAL") await openDocuments(source);
      else { const updatedSource = data.sources.find((item) => item.id === source.id) || source; await openLocal(updatedSource); }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo capturar la fuente."); }
    finally { setBusy(null); }
  }
  async function openLocal(source: Source, q = "") {
    setSelected(source); setLocalSearch(q);
    try {
      const response = await fetch(`/api/sources/${source.id}/records?limit=20${q ? `&q=${encodeURIComponent(q)}` : ""}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo leer el contenido local.");
      setRecords(body.rows); setRecordsTotal(body.total);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el contenido local."); }
  }
  async function openDocuments(source:Source){setSelected(source);setDocuments([]);try{const response=await fetch(`/api/sources/${source.id}/documents`,{cache:"no-store"});const body=await response.json();if(!response.ok)throw new Error(body.error||"No se pudieron cargar los PDF locales.");setDocuments(body.documents||[])}catch(e){setError(e instanceof Error?e.message:"No se pudieron cargar los PDF locales.")}}
  const trackedIds = new Set(data.sources.map((source) => source.datasetId).filter(Boolean));

  return <Box className="app-content">
    <Box className="page-heading"><Box><Typography className="eyebrow">Observatorio · curaduría de datos</Typography><Typography variant="h1" sx={{ fontSize: { xs: 34, md: 46 }, mt: .5 }}>Fuentes e integraciones</Typography><Typography color="text.secondary" sx={{ mt: 1, maxWidth: 780 }}>Índice de fuentes oficiales, mecanismos de acceso y copias locales con procedencia y fecha de captura. Los registros externos quedan en el archivo de fuentes; su incorporación a POAs o normas requiere revisión ETL.</Typography></Box><Chip icon={<StorageRounded />} label="Índice local + catálogo API" variant="outlined" /></Box>
    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}{message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}
    <Card variant="outlined" sx={{ mb: 3, borderRadius: 3 }}><CardContent><Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}><SearchRounded color="primary"/><Typography variant="h6">Buscar en Datos Abiertos Colombia</Typography><Tooltip title="Consulta el catálogo público de Datos Abiertos Colombia. Los resultados solo se leen hasta que decides agregarlos."><Typography variant="body2" color="primary.main" sx={{ cursor: "help", textDecoration: "underline dotted" }}>¿Cómo funciona?</Typography></Tooltip></Stack><Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Busca conjuntos publicados sobre POAs, comunidades, consulta previa, ambiente, normas y jurisprudencia.</Typography><Box component="form" onSubmit={searchCatalog} sx={{ display: "flex", gap: 1 }}><TextField fullWidth size="small" label="Términos de búsqueda" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ej. consulta previa, resguardos, jurisprudencia indígena" slotProps={{ input: { endAdornment: <InputAdornment position="end"><Tooltip title="Buscar conjuntos oficiales"><IconButton type="submit" aria-label="Buscar en el catálogo"><SearchRounded/></IconButton></Tooltip></InputAdornment> } }} /><Button type="submit" variant="contained" disabled={searching}>{searching ? <CircularProgress size={20} color="inherit"/> : "Buscar"}</Button></Box></CardContent></Card>

    {data.catalog.length > 0 && <><Typography variant="h5" sx={{ mb: 1.5, fontFamily: "Georgia,serif" }}>Resultados del catálogo externo</Typography><Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2,minmax(0,1fr))" }, gap: 1.5, mb: 3 }}>{data.catalog.map((item, index) => <Card key={item.datasetId} variant="outlined" sx={{ display: "grid", gridTemplateColumns: "96px minmax(0,1fr)", overflow: "hidden", borderRadius: 2.5 }}><CardMedia component="img" image={art[index % art.length]} alt="" sx={{ width: 96, height: "100%", minHeight: 180, objectFit: "cover" }}/><CardContent sx={{ minWidth: 0 }}><Stack direction="row" spacing={.7} sx={{ alignItems: "center", flexWrap: "wrap", mb: .7 }}><Chip size="small" label={item.datasetId}/><Chip size="small" variant="outlined" label={item.category}/></Stack><Typography variant="subtitle1" sx={{ fontWeight: 750 }}>{item.title}</Typography><Typography variant="caption" color="text.secondary">{item.publisher} · actualización registrada: {fmtDate(item.updatedAt)}</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: .8, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.description || "Sin descripción publicada."}</Typography><Stack direction="row" spacing={1} sx={{ mt: 1.2, alignItems: "center" }}><Button size="small" disabled={busy === item.datasetId || trackedIds.has(item.datasetId)} onClick={() => void register(item)}>{trackedIds.has(item.datasetId) ? "Ya está en el índice" : busy === item.datasetId ? "Agregando…" : "Agregar fuente"}</Button><Tooltip title="Abrir ficha oficial del conjunto"><IconButton size="small" component="a" href={item.sourceUrl} target="_blank" rel="noreferrer" aria-label="Abrir ficha oficial"><OpenInNewRounded fontSize="small"/></IconButton></Tooltip></Stack></CardContent></Card>)}</Box></>}

    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}><Typography variant="h5" sx={{ fontFamily: "Georgia,serif" }}>Índice de fuentes</Typography>{loading && <CircularProgress size={18}/>}</Stack>
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2,minmax(0,1fr))" }, gap: 1.5 }}>{data.sources.map((source, index) => <Card key={source.id} variant="outlined" sx={{ borderRadius: 2.5, overflow: "hidden" }}><CardMedia component="img" image={art[(index + 1) % art.length]} alt="" sx={{ height: 104, objectFit: "cover" }}/><CardContent><Stack direction="row" spacing={.8} sx={{ alignItems: "center", flexWrap: "wrap", mb: .8 }}><Chip size="small" label={source.category}/><Chip size="small" variant="outlined" color={source.lastSyncStatus === "FAILED" ? "error" : source.lastSyncStatus === "SUCCEEDED" ? "success" : "default"} label={source.lastSyncStatus}/></Stack><Typography variant="h6">{source.title}</Typography><Typography variant="body2" color="text.secondary">{source.publisher}</Typography><Typography variant="caption" color="text.secondary" sx={{ mt: .8, display: "block" }}>{source.connector === "SOCRATA" ? `API Socrata · ${source.datasetId}` : "PDF oficial · copia preservada en MySQL"} · {source.updateFrequency}</Typography><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Última captura: {fmtDate(source.lastSyncAt)} · {source.connector === "DOCUMENTAL" ? `${source.documentCount} PDF locales` : `${source.localCount.toLocaleString("es-CO")} registros locales`}</Typography><Typography variant="caption" color={source.backfillComplete ? "success.main" : "warning.main"} sx={{ display: "block", mt: .4 }}>{source.connector === "DOCUMENTAL" ? "Captura documental periódica · hash y procedencia conservados" : source.backfillComplete ? "Histórico inicial completo · actualización incremental diaria" : `Descarga histórica por lotes · cursor ${Number(source.backfillOffset || 0).toLocaleString("es-CO")}`}</Typography><Stack direction="row" spacing={1} sx={{ mt: 1.2, flexWrap: "wrap" }}><Tooltip title={source.connector === "SOCRATA" ? "Captura incremental de filas modificadas y guarda una copia local con hash y procedencia." : "Busca los documentos actuales del portal institucional y conserva el PDF local con SHA-256 y fecha de captura."}><span><Button size="small" variant="contained" disabled={busy === source.id} startIcon={busy === source.id ? <CircularProgress size={15} color="inherit"/> : <SyncRounded/>} onClick={() => void sync(source)}>{busy === source.id ? "Actualizando" : "Actualizar copia local"}</Button></span></Tooltip>{source.connector === "DOCUMENTAL" ? <Button size="small" startIcon={<DownloadDoneRounded/>} disabled={source.documentCount === 0} onClick={() => void openDocuments(source)}>PDF locales</Button> : <Button size="small" startIcon={<DownloadDoneRounded/>} disabled={source.localCount === 0} onClick={() => void openLocal(source)}>Contenido local</Button>}<Tooltip title="Abrir portal oficial"><IconButton size="small" component="a" href={source.sourceUrl} target="_blank" rel="noreferrer" aria-label="Abrir portal oficial"><OpenInNewRounded fontSize="small"/></IconButton></Tooltip></Stack>{source.lastError && <Alert severity="error" sx={{ mt: 1 }}>{source.lastError}</Alert>}</CardContent></Card>)}</Box>

    {selected && <Card variant="outlined" sx={{ mt: 3, borderRadius: 3 }}><CardContent><Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}><Box><Typography className="eyebrow">{selected.connector === "DOCUMENTAL" ? "Archivo documental local" : `Copia local · ${selected.datasetId}`}</Typography><Typography variant="h5" sx={{ fontFamily: "Georgia,serif" }}>{selected.title}</Typography>{selected.connector === "DOCUMENTAL" ? <Typography variant="body2" color="text.secondary">PDF preservados en MySQL con fecha de captura, URL de origen y SHA-256.</Typography> : <Typography variant="body2" color="text.secondary">{recordsTotal.toLocaleString("es-CO")} registros locales encontrados · originales preservados como JSON con hash de integridad.</Typography>}</Box><Button onClick={() => { setSelected(null); setRecords([]); setDocuments([]); }}>Cerrar</Button></Stack><Divider sx={{ my: 1.5 }}/>{selected.connector === "DOCUMENTAL" ? <List>{documents.map((document)=><ListItem key={document.id} divider alignItems="flex-start" secondaryAction={<Button size="small" component="a" href={`/api/sources/documents/${document.id}`}>Descargar PDF</Button>}><ListItemText primary={document.title} secondary={<>{(document.byteSize/1024/1024).toFixed(2)} MB · SHA-256 {document.sha256} · capturado {fmtDate(document.fetchedAt)}<br/>Origen: {document.originalUrl}</>} slotProps={{primary:{variant:"body2",sx:{fontWeight:700}},secondary:{variant:"caption",sx:{pr:12}}}}/></ListItem>)}</List> : <><TextField fullWidth size="small" label="Buscar dentro de la copia local" value={localSearch} onChange={(event) => setLocalSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void openLocal(selected, localSearch); }} helperText="Pulsa Enter para filtrar los registros que ya están en la base local."/><List sx={{ mt: 1 }}>{records.map((record) => { const values = Object.entries(record.payload).filter(([key]) => !key.startsWith(":")); const title = String(values[0]?.[1] ?? record.externalKey); const rest = values.slice(1, 5).map(([key, value]) => `${key}: ${String(value ?? "")}`).join(" · "); return <ListItem key={record.externalKey} divider alignItems="flex-start"><ListItemText primary={title} secondary={<>{rest}<br/>ID origen: {record.externalKey} · actualizado en fuente: {record.sourceUpdatedAt || "sin fecha"} · copia local: {fmtDate(record.fetchedAt)}</>} slotProps={{ primary: { variant: "body2", sx: { fontWeight: 700 } }, secondary: { variant: "caption" } }}/></ListItem>; })}</List>{records.length === 0 && <Alert severity="info">Esta fuente todavía no tiene registros capturados localmente.</Alert>}</>}</CardContent></Card>}
    <Alert severity="info" sx={{ mt: 3 }}>Las API públicas no reemplazan la verificación jurídica ni la validación de datos de comunidades. La captura guarda el origen y el momento de consulta; para cambiar las tablas operativas utiliza ETL con revisión humana. No se consulta ni se almacena información privada o restringida.</Alert>
  </Box>;
}
