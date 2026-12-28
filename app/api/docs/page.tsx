import type {Metadata} from "next";
import {Box,Button,Chip,Stack,Typography} from "@mui/material";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import {SwaggerViewer} from "./swagger-viewer";

export const metadata:Metadata={title:"API del Observatorio | Fundación Munay Sune",description:"Referencia interactiva OpenAPI y Swagger para la API JSON del Observatorio Munay Sune."};

export default function ApiDocsPage(){return <Box className="app-content" sx={{maxWidth:1440}}><Stack direction={{xs:"column",sm:"row"}} sx={{alignItems:{sm:"center"},justifyContent:"space-between",gap:2,mb:2}}><Box><Typography variant="overline" color="primary.main">Desarrolladores · OpenAPI 3.1</Typography><Typography variant="h1" sx={{fontSize:{xs:32,md:42},mt:.5}}>API del Observatorio</Typography><Typography color="text.secondary" sx={{mt:.6}}>Modelos, rutas y filtros LoopBack listos para explorar.</Typography></Box><Stack direction="row" spacing={1}><Chip label="JSON" color="primary" variant="outlined"/><Button component="a" href="/openapi.json" target="_blank" rel="noreferrer" variant="outlined" endIcon={<OpenInNewRounded/>}>Ver OpenAPI JSON</Button></Stack></Stack><SwaggerViewer/></Box>}
