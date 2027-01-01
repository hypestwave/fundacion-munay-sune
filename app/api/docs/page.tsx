import type {Metadata} from "next";
import {Box,Button,Chip,Stack,Typography} from "@mui/material";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import {SwaggerViewer} from "./swagger-viewer";
import {PageHero} from "../../observatorio/page-hero";

export const metadata:Metadata={title:"API del Observatorio en DD. HH. | Fundación Munay Sune",description:"Referencia interactiva OpenAPI y Swagger para la API JSON del Observatorio en DD. HH. Munay Sune."};

export default function ApiDocsPage(){return <Box className="app-content" sx={{maxWidth:1440}}><PageHero eyebrow="API Munay Sune · OpenAPI 3.1" title="Integra modelos y fuentes del Observatorio en DD. HH." description="Explora rutas JSON, modelos relacionales y filtros LoopBack. La API del Observatorio en DD. HH. conecta registros territoriales, agenda, legislación y publicaciones." image="/assets/bosque.webp" actions={<Button component="a" href="/openapi.json" target="_blank" rel="noreferrer" variant="contained" endIcon={<OpenInNewRounded/>} sx={{bgcolor:"#fffefa",color:"#214a3d","&:hover":{bgcolor:"#edf1e9"}}}>Ver OpenAPI JSON</Button>}/><SwaggerViewer/></Box>}
