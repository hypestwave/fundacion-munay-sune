"use client";
import{useEffect,useState}from"react";
import{Alert,Box,Button,Card,CardContent,Chip,CircularProgress,Divider,Link as MLink,Stack,TextField,Typography}from"@mui/material";
import SearchRounded from"@mui/icons-material/SearchRounded";
import {PageHero}from"./page-hero";
type Item=Record<string,any>;
const art={norms:"/assets/biodiversidad.webp",publications:"/assets/rio.webp"};

export function Catalog({title,subtitle,endpoint,kind}:{title:string;subtitle:string;endpoint:string;kind?:"norms"|"agenda"|"publications"}){
  const[data,setData]=useState<Item[]>([]),[q,setQ]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
  useEffect(()=>{let on=true;const t=setTimeout(async()=>{setLoading(true);try{const r=await fetch(`${endpoint}?q=${encodeURIComponent(q)}`,{cache:"no-store"}),j=await r.json();if(!r.ok)throw Error(j.error||"No se pudo cargar la información");if(on){setData(j.rows||[]);setError("")}}catch(e){if(on)setError(e instanceof Error?e.message:"Servicio no disponible")}finally{if(on)setLoading(false)}},180);return()=>{on=false;clearTimeout(t)}},[endpoint,q]);
  const image=kind?art[kind as keyof typeof art]||"/assets/humedal.webp":"/assets/humedal.webp";
  return <Box className="app-content"><PageHero eyebrow="Observatorio territorial · fuentes verificables" title={title} description={subtitle} image={image} actions={<TextField fullWidth label="Buscar en el catálogo" value={q} onChange={e=>setQ(e.target.value)} sx={{bgcolor:"#fffefa",borderRadius:1.5,"& .MuiInputBase-root":{color:"#263c31"}}} slotProps={{input:{startAdornment:<SearchRounded fontSize="small" sx={{mr:1,color:"text.secondary"}}/>}}}/>}/>
    {error&&<Alert severity="info" sx={{mb:2}}>{error}</Alert>}{loading&&<CircularProgress size={22}/>}
    <Stack spacing={1.5}>{!loading&&!data.length&&<Card><CardContent><Typography color="text.secondary">Aún no hay registros para esta búsqueda. Las cargas nuevas se incorporan con fuente y estado identificados.</Typography></CardContent></Card>}{data.map((x,i)=><Card key={x.id||i} variant="outlined" sx={{borderRadius:2.5}}><CardContent><Stack direction={{xs:"column",sm:"row"}} sx={{justifyContent:"space-between",gap:1}}><Box><Typography variant="h6" sx={{fontSize:{xs:18,md:20}}}>{x.title}</Typography><Typography variant="body2" color="text.secondary" sx={{mt:.5}}>{x.summary||x.category||x.kind||"Registro del observatorio"}</Typography></Box><Chip label={x.status||x.authority||x.chamber||x.kind||"Referencia"} size="small" variant="outlined" sx={{alignSelf:{xs:"flex-start",sm:"center"}}}/></Stack><Divider sx={{my:1.4}}/><Stack direction="row" spacing={2} useFlexGap sx={{flexWrap:"wrap",alignItems:"center"}}><Typography variant="caption">{x.issuedOn||x.publishedOn||x.updatedAt||"Fecha por verificar"}</Typography>{x.jurisdiction&&<Typography variant="caption">{x.jurisdiction}</Typography>}{x.category&&<Typography variant="caption">{x.category}</Typography>}{x.pueblo&&<Typography variant="caption">Pueblo: {x.pueblo}</Typography>}{x.localDocumentUrl&&<Button size="small" component="a" href={x.localDocumentUrl} target="_blank" rel="noreferrer">Abrir copia local</Button>}{x.sourceUrl&&<MLink href={x.sourceUrl} target="_blank" rel="noreferrer">Fuente original</MLink>}</Stack></CardContent></Card>)}</Stack>
  </Box>
}
