"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Box, Button, Card, CardActionArea, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Typography } from "@mui/material";
import MapRounded from "@mui/icons-material/MapRounded";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import GavelRounded from "@mui/icons-material/GavelRounded";
import LibraryBooksRounded from "@mui/icons-material/LibraryBooksRounded";
import ApiRounded from "@mui/icons-material/ApiRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { TerritoryBanner } from "./territory-banner";
import { PageHero } from "./page-hero";
import banners from "./banner-manifest.json";

const modules = [
  { title:"Proyectos, Obras y Actividades (POA)", text:"Mapa, comunidades y etapas de consulta previa libre e informada.", href:"/observatorio/poas", icon:<MapRounded/>, image:2 },
  { title:"Reportes territoriales", text:"Analiza la distribución y novedades de los registros por periodo.", href:"/observatorio/reportes", icon:<AssessmentRounded/>, image:9 },
  { title:"Agenda legislativa y judicial", text:"Consulta actuaciones, radicados y documentos de origen.", href:"/observatorio/agenda", icon:<AccountBalanceRounded/>, image:16 },
  { title:"Normas y jurisprudencia", text:"Localiza decisiones y normas para apoyar la investigación jurídica.", href:"/observatorio/normas", icon:<GavelRounded/>, image:23 },
  { title:"Boletines y biblioteca", text:"Consulta publicaciones y previsualiza documentos disponibles.", href:"/observatorio/publicaciones", icon:<LibraryBooksRounded/>, image:30 },
  { title:"API y Swagger", text:"Consulta los modelos y filtros de la API del Observatorio.", href:"/api/docs", icon:<ApiRounded/>, image:37 },
];
type Metrics = { generatedAt:string; totals:{poas:number; relationships:number; communities:number}; sectors:{label:string;value:number}[]; departments:{label:string;value:number}[]; monthly:{month:string;value:number;poas:number}[]; recent:{id:number;title:string;kind:string;publishedOn:string|null;sourceUrl:string}[] };
const number = (n:number) => n.toLocaleString("es-CO");

export function ObservatorySummary() {
  const [data,setData] = useState<Metrics|null>(null);
  const [error,setError] = useState("");
  const [welcome,setWelcome] = useState(true);
  const [slide,setSlide] = useState(0);
  useEffect(()=>{const controller=new AbortController(); fetch("/api/observatorio/metrics",{signal:controller.signal,cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("No se pudieron cargar las métricas.");return r.json()}).then(setData).catch(e=>{if(e.name!=="AbortError")setError(e.message)});return()=>controller.abort()},[]);
  return <Box className="app-content" sx={{p:{xs:2,md:3},minHeight:"calc(100dvh - 68px)",bgcolor:"#f4f1e8"}}>
    <PageHero eyebrow="Resumen del Observatorio" title="Territorio y consulta previa" description="Explora registros, reportes y fuentes sobre la consulta previa libre e informada de los pueblos indígenas." image="/assets/observatorio-banners/territorio-01.webp"/>
    {error&&<Alert severity="error">{error}</Alert>}
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",lg:"repeat(3,1fr)"},gap:1.5,mb:2.5}}>{[["POAs",data?.totals.poas],["Vínculos POA–comunidad",data?.totals.relationships],["Comunidades relacionadas",data?.totals.communities]].map(([label,value])=><Card key={label} variant="outlined"><CardContent><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="h4" color="primary.main">{typeof value==="number"?number(value):"…"}</Typography></CardContent></Card>)}</Box>
    <Typography variant="h5" sx={{mb:1.5}}>Explorar el Observatorio</Typography>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"repeat(2,minmax(0,1fr))",xl:"repeat(3,minmax(0,1fr))"},gap:1.5}}>{modules.map(m=><Card key={m.href} variant="outlined" sx={{overflow:"hidden",borderRadius:3}}><CardActionArea component={Link} href={m.href} sx={{display:"block",textAlign:"left",height:"100%",position:"relative",overflow:"hidden",color:"white",minHeight:190,"& .module-photo":{position:"absolute",inset:0,backgroundImage:`url('${banners[m.image].image}')`,backgroundSize:"cover",backgroundPosition:"center",transition:"transform .45s ease"},"&:hover .module-photo, &:focus-visible .module-photo":{transform:"scale(1.07)"},"& .module-description":{opacity:{xs:1,md:.85},transition:"opacity .25s ease, transform .25s ease"},"&:hover .module-description, &:focus-visible .module-description":{opacity:1,transform:"translateY(-3px)"},"@media (prefers-reduced-motion: reduce)":{"& .module-photo, & .module-description":{transition:"none"}}}}><Box className="module-photo"/><Box sx={{position:"absolute",inset:0,background:"linear-gradient(0deg,rgba(13,38,30,.96),rgba(13,38,30,.35) 75%,rgba(13,38,30,.18))"}}/><CardContent sx={{position:"relative",minHeight:190,display:"flex",flexDirection:"column",justifyContent:"flex-end",p:2.3}}><Box sx={{width:38,height:38,display:"grid",placeItems:"center",bgcolor:"#ffffff30",border:"1px solid #ffffff55",borderRadius:2,mb:1}}>{m.icon}</Box><Typography variant="h6" sx={{fontSize:19,lineHeight:1.2,fontWeight:700}}>{m.title}</Typography><Typography className="module-description" variant="body2" sx={{mt:.7,color:"#edf3eb"}}>{m.text}</Typography></CardContent></CardActionArea></Card>)}</Box>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",lg:"minmax(0,2fr) minmax(180px,1fr)"},gap:2,mt:3}}>
      <Card variant="outlined"><CardContent><Typography variant="h6">Distribución por sector</Typography><Typography variant="body2" color="text.secondary">POAs actuales por sector registrado.</Typography>{data?.sectors.map((s,i)=><Box key={s.label} sx={{mt:1.3}}><Stack direction="row" sx={{justifyContent:"space-between",gap:1}}><Typography variant="caption">{s.label}</Typography><Typography variant="caption">{number(s.value)}</Typography></Stack><Box sx={{height:8,borderRadius:4,bgcolor:"#e1e6dc",overflow:"hidden"}}><Box sx={{height:"100%",width:`${100*s.value/(data.sectors[0]?.value||1)}%`,bgcolor:i%2?"#78977e":"primary.main"}}/></Box></Box>)}</CardContent></Card>
      <Card variant="outlined"><TerritoryBanner index={43} vertical/><CardContent><Typography variant="h6">Novedades y seguimiento</Typography><Typography variant="body2" color="text.secondary">Consulta la agenda y filtra los reportes por periodo para revisar cambios documentados.</Typography><Button component={Link} href="/observatorio/reportes">Ir a reportes</Button></CardContent></Card>
    </Box>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",lg:"1fr 1fr"},gap:2,mt:2}}>
      <Card variant="outlined"><CardContent><Typography variant="h6">Actividad mensual documentada</Typography><Typography variant="caption" color="text.secondary">Eventos de etapa por fecha de realización o acto administrativo.</Typography>{data?.monthly?.map(m=><Stack key={m.month} direction="row" sx={{justifyContent:"space-between",py:.5,borderBottom:"1px solid #e1e6dc"}}><Typography variant="body2">{m.month}</Typography><Typography variant="body2">{number(m.value)} eventos · {number(m.poas)} POAs</Typography></Stack>)}</CardContent></Card>
      <Card variant="outlined"><CardContent><Typography variant="h6">Publicaciones incorporadas</Typography>{data?.recent?.map(p=><Typography key={p.id} variant="body2" sx={{my:1}}><a href={p.sourceUrl} target="_blank" rel="noreferrer">{p.title}</a> · {p.kind}</Typography>)}<Button component={Link} href="/observatorio/normas">Consultar jurisprudencia</Button></CardContent></Card>
    </Box>
    <Dialog open={welcome} onClose={()=>setWelcome(false)} fullWidth maxWidth="sm"><DialogTitle>Conoce el Observatorio · {slide+1} de {modules.length}</DialogTitle><DialogContent><TerritoryBanner index={modules[slide].image}/><Stack direction="row" spacing={1} sx={{mt:2,alignItems:"center"}}>{modules[slide].icon}<Typography variant="h6">{modules[slide].title}</Typography></Stack><Typography color="text.secondary">{modules[slide].text}</Typography></DialogContent><DialogActions><Button onClick={()=>setWelcome(false)}>Cerrar</Button><IconButton aria-label="Anterior" onClick={()=>setSlide((slide+modules.length-1)%modules.length)}><ChevronLeftRounded/></IconButton><IconButton aria-label="Siguiente" onClick={()=>setSlide((slide+1)%modules.length)}><ChevronRightRounded/></IconButton></DialogActions></Dialog>
  </Box>;
}
