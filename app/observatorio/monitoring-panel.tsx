"use client";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography } from "@mui/material";
type Source={title:string;status:string;records:number;documents:number;remoteRecords:number|null;lastSync:string|null;frequency:string};
type Snapshot={date:string;metrics:Record<string,number>;coverage:Source[];alerts:{source:string;status:string}[]};
type History={latest:Snapshot|null;history:{date:string;metrics:Record<string,number>}[];reportMonths:string[]};
type MonthlyReport={month:string;asOf:string;baselineDate:string;snapshotDays:number;changes:Record<string,number>;latest:Record<string,number>;stages?:{label:string;value:number}[];territories?:{label:string;value:number}[];methodology?:string};
const fmt=(n:number)=>Number(n||0).toLocaleString("es-CO");
export function MonitoringPanel(){
  const [data,setData]=useState<History|null>(null),[error,setError]=useState("");
  const [report,setReport]=useState<MonthlyReport|null>(null);
  async function openReport(month:string){try{const r=await fetch(`/api/observatorio/seguimiento?month=${month}`,{cache:"no-store"});if(!r.ok)throw Error("No se pudo abrir el reporte.");setReport(await r.json());setError("")}catch(e){setError(e instanceof Error?e.message:"Error al abrir el reporte.")}}
  useEffect(()=>{const c=new AbortController();fetch("/api/observatorio/seguimiento",{signal:c.signal,cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("No se pudo consultar el seguimiento.");return r.json()}).then(setData).catch(e=>{if(e.name!=="AbortError")setError(e.message)});return()=>c.abort()},[]);
  const latest=data?.latest;
  return <Card variant="outlined" sx={{mt:3,borderRadius:3}}><CardContent>
    <Typography variant="h5">Seguimiento de actualización</Typography>
    <Typography variant="body2" color="text.secondary">Cobertura de fuentes, cortes diarios y reportes mensuales del Observatorio en DD. HH.</Typography>
    {error&&<Alert severity="error">{error}</Alert>}
    {data&&!latest&&<Alert severity="info" sx={{mt:1}}>Aún no hay cortes diarios registrados.</Alert>}
    {latest&&<><Stack direction="row" spacing={1} useFlexGap sx={{mt:1.5,flexWrap:"wrap"}}><Chip label={`Corte ${latest.date}`} color="primary"/><Chip variant="outlined" label={`${fmt(latest.metrics.pendingNormalization)} registros por normalizar`}/><Chip variant="outlined" label={`${fmt(latest.metrics.documents)} documentos archivados`}/></Stack>
      {latest.alerts.length>0&&<Alert severity="warning" sx={{mt:1.5}}>{latest.alerts.length} fuentes requieren revisión por estado o antigüedad del último intento.</Alert>}
      <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",lg:"1fr 1fr"},gap:1.5,mt:2}}>{latest.coverage.map(s=><Card key={s.title} variant="outlined"><CardContent><Typography variant="subtitle2">{s.title}</Typography><Typography variant="caption" color="text.secondary">{s.status} · {s.frequency}</Typography>{s.remoteRecords!=null?<><LinearProgress variant="determinate" value={Math.min(100,100*s.records/(s.remoteRecords||1))} sx={{my:1,borderRadius:4}}/><Typography variant="body2">{fmt(s.records)} de {fmt(s.remoteRecords)} registros remotos</Typography></>:<Typography variant="body2">{fmt(s.records)} registros · {fmt(s.documents)} documentos</Typography>}<Typography variant="caption" color="text.secondary">Último intento · {s.lastSync||"Sin registro"}</Typography></CardContent></Card>)}</Box>
      <Typography variant="h6" sx={{mt:2}}>Histórico de cortes</Typography>
      {data?.history.slice(0,7).map(h=><Stack key={h.date} direction="row" sx={{justifyContent:"space-between",gap:1,py:.5,borderBottom:"1px solid #e1e6dc"}}><Typography variant="body2">{h.date}</Typography><Typography variant="body2">{fmt(h.metrics.poas)} POAs · {fmt(h.metrics.metadataRecords)} metadatos</Typography></Stack>)}
      <Stack direction="row" spacing={1} useFlexGap sx={{mt:1.5,flexWrap:"wrap"}}>{data?.reportMonths.map(m=><Button key={m} size="small" variant="outlined" onClick={()=>void openReport(m)}>Reporte {m}</Button>)}</Stack>
    </>}
    <Dialog open={Boolean(report)} onClose={()=>setReport(null)} fullWidth maxWidth="sm"><DialogTitle>Reporte mensual {report?.month}</DialogTitle><DialogContent>{report&&<Stack spacing={1}><Typography variant="body2" color="text.secondary">Corte {report.asOf} · {report.snapshotDays} días registrados desde {report.baselineDate}</Typography><Typography variant="h6">Variación del catálogo</Typography>{Object.entries(report.changes).map(([key,value])=><Stack key={key} direction="row" sx={{justifyContent:"space-between"}}><Typography variant="body2">{labels[key]||key}</Typography><Typography variant="body2">{value>0?"+":""}{value.toLocaleString("es-CO")}</Typography></Stack>)}<Typography variant="h6">Etapas del mes</Typography>{report.stages?.map(s=><Typography key={s.label} variant="body2">{s.label} · {fmt(s.value)} eventos</Typography>)}<Typography variant="h6">Territorios del mes</Typography>{report.territories?.map(s=><Typography key={s.label} variant="body2">{s.label} · {fmt(s.value)} POAs</Typography>)}<Typography variant="caption" color="text.secondary">{report.methodology}</Typography></Stack>}</DialogContent><DialogActions>{report&&<Button component="a" href={`/api/observatorio/seguimiento?month=${report.month}`} target="_blank" rel="noreferrer">Abrir JSON</Button>}<Button onClick={()=>setReport(null)}>Cerrar</Button></DialogActions></Dialog>
  </CardContent></Card>;
}
const labels:Record<string,string>={poas:"POAs",relationships:"Vínculos",communities:"Comunidades",norms:"Normas",agenda:"Agenda",publications:"Publicaciones",documents:"Documentos",metadataRecords:"Metadatos",pendingNormalization:"Pendientes de normalización"};
