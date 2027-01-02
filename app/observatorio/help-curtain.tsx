"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Typography } from "@mui/material";
import HelpOutlineRounded from "@mui/icons-material/HelpOutlineRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import MapRounded from "@mui/icons-material/MapRounded";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import GavelRounded from "@mui/icons-material/GavelRounded";
import LibraryBooksRounded from "@mui/icons-material/LibraryBooksRounded";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import ApiRounded from "@mui/icons-material/ApiRounded";
import banners from "./banner-manifest.json";

const slides = [
  { path:"/observatorio", title:"Resumen", icon:<DashboardRounded/>, image:0, text:"El Observatorio en DD. HH. Munay Sune reúne indicadores y fuentes para dar seguimiento al derecho de los pueblos indígenas a la consulta previa, libre e informada. También permite consultar registros de afectaciones y jurisprudencia relacionada.", tips:["Revisa los conteos y la distribución por sector.","Abre un módulo para profundizar en sus registros."] },
  { path:"/observatorio/poas", title:"Proyectos, Obras y Actividades (POA)", icon:<MapRounded/>, image:8, text:"Explora la incidencia territorial de proyectos, obras y actividades en comunidades indígenas y sus procesos de consulta previa libre e informada.", tips:["Filtra el mapa y la tabla por territorio, sector o estado.","Abre un marcador para consultar etapas y fuentes."] },
  { path:"/observatorio/reportes", title:"Reportes y novedades", icon:<AssessmentRounded/>, image:15, text:"Consulta novedades mensuales, cortes cronológicos y reportes PDF sobre consulta previa, afectaciones y jurisprudencia.", tips:["Aplica filtros para definir el corte.","Descarga tablas o abre el informe PDF del periodo."] },
  { path:"/observatorio/agenda", title:"Agenda legislativa y judicial", icon:<AccountBalanceRounded/>, image:22, text:"Consulta actuaciones y decisiones con sus fechas y documentos de origen.", tips:["Alterna entre calendario, tabla y archivos.","Abre una ficha para revisar sus metadatos."] },
  { path:"/observatorio/normas", title:"Normas y jurisprudencia", icon:<GavelRounded/>, image:29, text:"Localiza normas y providencias para apoyar la investigación jurídica.", tips:["Busca por tema, autoridad o jurisdicción.","Consulta el documento y su fuente."] },
  { path:"/observatorio/publicaciones", title:"Boletines y biblioteca", icon:<LibraryBooksRounded/>, image:36, text:"Consulta publicaciones y documentos asociados al seguimiento territorial.", tips:["Busca por pueblo, región o tema.","Previsualiza los PDF disponibles."] },
  { path:"/api/docs", title:"API y Swagger", icon:<ApiRounded/>, image:43, text:"Consulta los modelos y filtros de la API documentada.", tips:["Revisa las rutas y parámetros disponibles.","Consulta las respuestas desde Swagger."] },
];

export function HelpCurtain() {
  const path = usePathname();
  const [open,setOpen] = useState(false);
  const [index,setIndex] = useState(0);
  const current = Math.max(0,slides.findIndex(s=>s.path!=="/observatorio" && path.startsWith(s.path)));
  useEffect(()=>{setIndex(current);setOpen(true)},[]);
  useEffect(()=>{const handler=()=>{setIndex(current);setOpen(true)};window.addEventListener("observatory-open-help",handler);return()=>window.removeEventListener("observatory-open-help",handler)},[current]);
  const showHelp = () => { setIndex(current); setOpen(true); };
  const slide = slides[index];
  return <>
    <IconButton onClick={showHelp} aria-label="Abrir recorrido de ayuda" color="primary"><HelpOutlineRounded/></IconButton>
    <Dialog open={open} onClose={()=>setOpen(false)} fullWidth maxWidth="md" slotProps={{paper:{sx:{minHeight:{sm:"min(650px, 90vh)"},maxHeight:"95dvh",display:"flex"}}}} aria-labelledby="help-carousel-title">
      <DialogTitle id="help-carousel-title" sx={{display:"flex",alignItems:"center",justifyContent:"space-between",fontFamily:"Georgia,serif"}}>Guía del Observatorio en DD. HH. <IconButton aria-label="Cerrar guía" onClick={()=>setOpen(false)}><CloseRounded/></IconButton></DialogTitle>
      <DialogContent sx={{pt:"8px!important"}}>
        <Box sx={{minHeight:{xs:210,sm:"clamp(300px, 49vh, 490px)"},p:{xs:2,sm:4},borderRadius:2.5,display:"flex",flexDirection:"column",justifyContent:"flex-end",color:"white",backgroundImage:`linear-gradient(0deg,rgba(16,43,34,.95),rgba(16,43,34,.22)),url('${banners[slide.image].image}')`,backgroundSize:"cover",backgroundPosition:"center"}}>
          <Box sx={{mb:1,"& svg":{fontSize:30}}}>{slide.icon}</Box><Typography variant="h5" sx={{fontFamily:"Georgia,serif"}}>{slide.title}</Typography><Typography variant="body2" sx={{mt:.7}}>{slide.text}</Typography>
        </Box>
        <Stack spacing={.8} sx={{mt:1.5}}>{slide.tips.map(t=><Typography key={t} variant="body2" color="text.secondary">• {t}</Typography>)}</Stack>
        <Typography variant="caption" color="text.secondary" sx={{display:"block",mt:1.5}}>Diapositiva {index+1} de {slides.length}</Typography>
      </DialogContent>
      <DialogActions sx={{px:2.5,pb:2,justifyContent:"space-between"}}><Button onClick={()=>setOpen(false)}>Cerrar guía</Button><Stack direction="row" spacing={.5}><IconButton aria-label="Diapositiva anterior" disabled={index===0} onClick={()=>setIndex(i=>i-1)}><ChevronLeftRounded/></IconButton><IconButton aria-label="Diapositiva siguiente" disabled={index===slides.length-1} onClick={()=>setIndex(i=>i+1)}><ChevronRightRounded/></IconButton></Stack></DialogActions>
    </Dialog>
  </>;
}
