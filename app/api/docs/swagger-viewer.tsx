"use client";

import { useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import specJson from "../../../public/openapi.json";

type Schema = { $ref?: string; type?: string | string[]; properties?: Record<string, Schema>; items?: Schema; required?: string[]; enum?: unknown[]; example?: unknown };
type Parameter = { $ref?: string; name?: string; in?: string; required?: boolean; description?: string; schema?: Schema; example?: unknown };
type Operation = { tags?: string[]; summary?: string; description?: string; parameters?: Parameter[]; requestBody?: { required?: boolean; content?: Record<string, { schema?: Schema }> } };
type Spec = { paths: Record<string, Record<string, Operation>>; tags: { name: string; description?: string }[] };
const spec = specJson as unknown as Spec;

function resolve<T>(value: T & { $ref?: string }): T {
  if (!value.$ref?.startsWith("#/")) return value;
  const target = value.$ref.slice(2).split("/").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], specJson);
  return (target || value) as T;
}

function example(schema?: Schema, depth = 0): unknown {
  if (!schema || depth > 4) return null;
  const s = resolve(schema);
  if (s.example !== undefined) return s.example;
  if (s.enum?.length) return s.enum[0];
  if (s.properties) return Object.fromEntries(Object.entries(s.properties).map(([key, value]) => [key, example(value, depth + 1)]));
  if (s.type === "array") return [];
  if (s.type === "integer" || s.type === "number") return 0;
  if (s.type === "boolean") return false;
  return "";
}

function Endpoint({ path, method, operation }: { path: string; method: string; operation: Operation }) {
  const params = (operation.parameters || []).map(p => resolve(p));
  const [values, setValues] = useState<Record<string, string>>({});
  const [body, setBody] = useState(() => JSON.stringify(example(operation.requestBody?.content?.["application/json"]?.schema), null, 2));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: string; text: string } | null>(null);
  const [error, setError] = useState("");

  async function execute() {
    setError("");
    setResult(null);
    let url = "/api" + path;
    const query = new URLSearchParams();
    for (const p of params) {
      if (!p.name) continue;
      const value = values[p.name] || "";
      if (p.required && !value.trim()) { setError("Completa el campo " + p.name + "."); return; }
      if (p.in === "path") url = url.replace("{" + p.name + "}", encodeURIComponent(value));
      else if (p.in === "query" && value !== "") query.append(p.name, value);
    }
    if (query.size) url += "?" + query.toString();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    setBusy(true);
    try {
      let payload: string | undefined;
      if (operation.requestBody) {
        try { payload = JSON.stringify(JSON.parse(body)); }
        catch { setError("El cuerpo debe ser un JSON válido."); return; }
      }
      const response = await fetch(url, {
        method: method.toUpperCase(), signal: controller.signal,
        ...(payload ? { headers: { "Content-Type": "application/json" }, body: payload } : {})
      });
      const raw = await response.text();
      let formatted = raw;
      try { formatted = JSON.stringify(JSON.parse(raw), null, 2); } catch { /* Plain text response. */ }
      setResult({ status: response.status + " " + response.statusText, text: formatted || "(Sin contenido)" });
    } catch (e) {
      setError(e instanceof Error && e.name === "AbortError" ? "La solicitud superó 30 segundos. Puedes volver a intentarlo." : "No fue posible completar la solicitud.");
    } finally { window.clearTimeout(timer); setBusy(false); }
  }

  return <Accordion disableGutters variant="outlined" sx={{mb:1, bgcolor:"#fffefa", overflow:"hidden"}}>
    <AccordionSummary expandIcon={<ExpandMoreRounded/>}>
      <Stack direction="row" spacing={1.5} sx={{minWidth:0, alignItems:"center"}}>
        <Chip label={method.toUpperCase()} size="small" sx={{fontWeight:700, bgcolor:method === "get" ? "#176a82" : "#24654d", color:"white", minWidth:52}}/>
        <Box sx={{minWidth:0}}><Typography sx={{fontFamily:"monospace",fontWeight:700,overflowWrap:"anywhere"}}>{path}</Typography>
          <Typography variant="body2" color="text.secondary">{operation.summary}</Typography></Box>
      </Stack>
    </AccordionSummary>
    <AccordionDetails>
      <Stack spacing={2}>
        {operation.description && <Typography variant="body2">{operation.description}</Typography>}
        {params.map(p => p.name && <TextField key={p.name} label={p.name + " · " + p.in} required={p.required} size="small"
          value={values[p.name] || ""} placeholder={String(p.example ?? "")}
          helperText={p.description} onChange={e => setValues(old => ({...old, [p.name!]:e.target.value}))}/>)}
        {operation.requestBody && <TextField label="Cuerpo JSON" multiline minRows={5} value={body} onChange={e => setBody(e.target.value)} sx={{fontFamily:"monospace"}}/>}
        <Button variant="contained" onClick={execute} disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit"/> : undefined}>{busy ? "Consultando…" : "Ejecutar"}</Button>
        {error && <Alert severity="warning">{error}</Alert>}
        {result && <Box><Typography variant="subtitle2">Respuesta · {result.status}</Typography>
          <Box component="pre" sx={{whiteSpace:"pre-wrap", overflowWrap:"anywhere", maxHeight:420, overflow:"auto", bgcolor:"#edf1e9", p:2, borderRadius:1}}>{result.text}</Box></Box>}
      </Stack>
    </AccordionDetails>
  </Accordion>;
}

export function SwaggerViewer() {
  const [filter, setFilter] = useState("");
  const entries = Object.entries(spec.paths).flatMap(([path, methods]) => Object.entries(methods).map(([method, operation]) => ({path, method, operation})));
  return <Box sx={{bgcolor:"#f4f1e8", p:{xs:2,md:3}, borderRadius:3}}>
    <Typography variant="h4" sx={{fontFamily:"Georgia,serif", mb:1}}>Explorador OpenAPI</Typography>
    <Typography color="text.secondary" sx={{mb:2}}>Abre una operación, completa sus parámetros y ejecuta la consulta.</Typography>
    <TextField fullWidth size="small" label="Filtrar operaciones" value={filter} onChange={e => setFilter(e.target.value)} sx={{mb:3}}/>
    {spec.tags.map(tag => {
      const rows = entries.filter(e => e.operation.tags?.includes(tag.name) && (e.path + " " + e.operation.summary + " " + tag.name).toLowerCase().includes(filter.toLowerCase()));
      return rows.length > 0 && <Box key={tag.name} sx={{mb:3}}>
        <Typography variant="h5" sx={{fontFamily:"Georgia,serif"}}>{tag.name}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{mb:1.5}}>{tag.description}</Typography>
        {rows.map(e => <Endpoint key={e.method + e.path} {...e}/>)}
      </Box>;
    })}
    <Button component="a" href="/openapi.json" target="_blank">Ver contrato OpenAPI JSON</Button>
  </Box>;
}
