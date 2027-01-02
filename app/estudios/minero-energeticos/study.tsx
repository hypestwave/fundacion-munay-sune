"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Container, Dialog, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import { Bar } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from "chart.js";
import { sectors, components } from "@/src/lib/energy-studies";
import type { XmSeries } from "@/src/lib/energy-xm";
import type { StudyPoint } from "./study-map";
import { EngineeringCalculator } from "./calculator";

ChartJS.register(CategoryScale,LinearScale,BarElement,Tooltip,Legend);
const StudyMap = dynamic(()=>import("./study-map"),{ssr:false,loading:()=> <Typography>Cargando mapa…</Typography>});
type Project = StudyPoint & {sector:string; technology:string; phase:string; department:string; municipality:string; capacityMw:number|null; voltageKv:number|null; footprintHa:number|null; sourceUrl:string; sourceDate:string; sourceKey:string|null; externalId:string|null; generationType:string|null; resource:string|null; registeredOn:string|null; constructionStartDate:string|null; operationDate:string|null; validUntil:string|null; regulatoryFramework:string|null; validityReason:string|null};
type Observation = {id:number; projectId:number; component:string; indicator:string; unit:string; baselineValue:number|null; measuredValue:number; observedOn:string; method:string; sourceUrl:string};
type SourceSync = {sourceKey:string;sourceUrl:string;sourceDate:string|null;sha256:string;fileSizeBytes:number;importedRows:number;status:string;finishedAt:string|null;message:string|null}|null;
const fmt=(n:number|string|null)=>n==null?"Sin dato":Number(n).toLocaleString("es-CO",{maximumFractionDigits:4});
const sources=[
  ["XM · Sinergox","https://sinergox.xm.com.co/"],
  ["XM · documentación de la API","https://github.com/EquipoAnaliticaXM/API_XM"],
  ["UPME · registro de proyectos de generación","https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/"],
];
const guide=[
  ["Agua","Caudal captado y vertido (m³/día), calidad (mg/L), ubicación y método de muestreo."],
  ["Aire y emisiones","Material particulado (µg/m³), gases y emisiones (t CO₂e), periodo y método de cálculo."],
  ["Suelo y biodiversidad","Área intervenida (ha), cobertura, fragmentación y registros de especies con esfuerzo de muestreo."],
  ["Ruido y vibración","Nivel sonoro dB(A), horario y punto receptor. Registrar condiciones de operación."],
  ["Desempeño energético","Potencia instalada (MW), tensión (kV), energía (kWh), disponibilidad y periodo de medición."],
  ["Residuos","Masa por tipo (kg o t), tratamiento, destino y soporte documental."],
];

export function EnergyStudy() {
  const [tab,setTab]=useState(0);
  const [projects,setProjects]=useState<Project[]>([]);
  const [observations,setObservations]=useState<Observation[]>([]);
  const [sourceSync,setSourceSync]=useState<SourceSync>(null);
  const [showAnmTitles,setShowAnmTitles]=useState(true);
  const [showAnmRequests,setShowAnmRequests]=useState(false);
  const [miningStatus,setMiningStatus]=useState("");
  const [series,setSeries]=useState<XmSeries[]>([]);
  const [xmError,setXmError]=useState("");
  const [dataError,setDataError]=useState("");
  const [sector,setSector]=useState("");
  const [selected,setSelected]=useState("");
  const [editor,setEditor]=useState(false);
  const [formKind,setFormKind]=useState<"project"|"observation">("project");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [form,setForm]=useState<Record<string,string>>({});
  const [loginOpen,setLoginOpen]=useState(false);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [loginError,setLoginError]=useState("");
  async function login(e:React.FormEvent) {
    e.preventDefault();setLoginError("");setBusy(true);
    try {
      const r=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const j=await r.json();if(!r.ok)throw Error(j.error||"No fue posible ingresar.");
      const me=await (await fetch("/api/auth/me",{cache:"no-store"})).json();
      setEditor(["ADMIN","EDITOR"].includes(me.user?.role));setLoginOpen(false);setPassword("");
    } catch(e){setLoginError(e instanceof Error?e.message:"No fue posible ingresar.");} finally{setBusy(false);}
  }
  const load=()=>{
    fetch("/api/estudios/energia",{cache:"no-store"}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j}).then(j=>{setProjects(j.projects);setObservations(j.observations);setSourceSync(j.sourceSync);setDataError("")}).catch(e=>setDataError(e.message));
  };
  useEffect(()=>{
    load();
    fetch("/api/auth/me").then(r=>r.json()).then(j=>setEditor(["ADMIN","EDITOR"].includes(j.user?.role))).catch(()=>{});
    fetch("/api/estudios/energia/xm").then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j}).then(j=>setSeries(j.series)).catch(e=>setXmError(e.message));
  },[]);
  const filtered=projects.filter(p=>!sector||p.sector===sector);
  const chosen=filtered.find(p=>String(p.id)===selected);
  const rows=observations.filter(o=>!chosen||o.projectId===chosen.id);
  const field=(key:string,label:string,type="text",required=true)=><TextField key={key} size="small" label={label} type={type} required={required} value={form[key]||""} slotProps={{inputLabel:{shrink:true}}} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}/>;
  const select=(key:string,label:string,options:readonly string[])=><TextField select size="small" required label={label} value={form[key]||""} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}>{options.map(o=><MenuItem key={o} value={o}>{o}</MenuItem>)}</TextField>;
  async function save(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setMessage("");
    const data:Record<string,unknown>={...form};
    const numeric=formKind==="project"?["latitude","longitude","capacityMw","voltageKv","footprintHa"]:["projectId","baselineValue","measuredValue"];
    for(const key of numeric) data[key]=form[key]?.trim()?Number(form[key]):null;
    try {
      const r=await fetch("/api/estudios/energia",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:formKind,data})});
      const j=await r.json();if(!r.ok)throw Error(j.error);
      setMessage("Registro guardado.");setForm({});load();
    } catch(e){setMessage(e instanceof Error?e.message:"No se pudo guardar.");} finally{setBusy(false);}
  }
  return <Box sx={{minHeight:"100vh",bgcolor:"#f3f1e9",color:"#183c32",pb:5}}>
    <Box component="header" sx={{bgcolor:"#fffefa",borderBottom:"1px solid #d9ded2",px:3,py:1.5,display:"flex",justifyContent:"space-between",alignItems:"center",gap:2}}>
      <Typography sx={{fontWeight:750}}>Fundación Munay Sune</Typography><Stack direction="row"><Button onClick={()=>setLoginOpen(true)}>Acceso editorial</Button><Button component={Link} href="/index.html">Volver al sitio</Button></Stack>
    </Box>
    <Dialog open={loginOpen} onClose={()=>setLoginOpen(false)} fullWidth maxWidth="xs">
      <DialogTitle>Acceso editorial</DialogTitle><DialogContent>
        <Box component="form" onSubmit={login} sx={{display:"grid",gap:2,pt:1}}>
          <TextField label="Correo" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/>
          <TextField label="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/>
          {loginError&&<Alert severity="warning">{loginError}</Alert>}
          <Button type="submit" variant="contained" disabled={busy}>Ingresar</Button>
        </Box>
      </DialogContent>
    </Dialog>
    <Container maxWidth="xl" sx={{pt:3}}>
      <Box sx={{borderRadius:3,p: {xs:3,md:5},color:"white",backgroundImage:"linear-gradient(90deg,rgba(17,46,36,.95),rgba(17,46,36,.55)),url('/assets/observatorio-banners/territorio-08.webp')",backgroundSize:"cover",backgroundPosition:"center",mb:3}}>
        <Typography variant="overline" sx={{letterSpacing:2}}>Estudios técnicos · Ingeniería electromecánica</Typography>
        <Typography variant="h3" sx={{fontFamily:"Georgia,serif",fontSize:{xs:30,md:44},my:1}}>Impacto ambiental minero-energético</Typography>
        <Typography sx={{maxWidth:820}}>Seguimiento de infraestructura, desempeño energético y variables ambientales mediante mediciones trazables por proyecto.</Typography>
      </Box>
      <Tabs value={tab} onChange={(_,v)=>setTab(v)} variant="scrollable" scrollButtons="auto" sx={{mb:3}} aria-label="Vistas del estudio">
        {["Proyectos y mapa","Afectaciones ambientales","Series XM","Método y fuentes",...(editor?["Registrar datos"]:[])].map(t=><Tab key={t} label={t}/>)}
      </Tabs>
      {dataError&&<Alert severity="warning" sx={{mb:2}}>{dataError}</Alert>}
      {tab===0&&<Stack spacing={2}>
        {sourceSync&&<Alert severity={sourceSync.status==="SUCCEEDED"?"success":"warning"} action={<Button color="inherit" size="small" component="a" href={sourceSync.sourceUrl} target="_blank" rel="noreferrer">Ver fuente</Button>}>
          UPME · corte {sourceSync.sourceDate?new Date(sourceSync.sourceDate).toLocaleDateString("es-CO",{timeZone:"UTC"}):"sin fecha"} · {Number(sourceSync.importedRows).toLocaleString("es-CO")} proyectos · sincronización {sourceSync.finishedAt?new Date(sourceSync.finishedAt).toLocaleString("es-CO"):"pendiente"}.
        </Alert>}
        <TextField select label="Sector" size="small" value={sector} onChange={e=>{setSector(e.target.value);setSelected("")}} sx={{maxWidth:380}}>
          <MenuItem value="">Todos los sectores</MenuItem>{sectors.map(s=><MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <Stack direction={{xs:"column",lg:"row"}} spacing={2}>
          <Box sx={{flex:1,minWidth:0}}>
            <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:"wrap",mb:1}}>
              <FormControlLabel control={<Checkbox size="small" checked={showAnmTitles} onChange={e=>setShowAnmTitles(e.target.checked)}/>} label="ANM · títulos vigentes"/>
              <FormControlLabel control={<Checkbox size="small" checked={showAnmRequests} onChange={e=>setShowAnmRequests(e.target.checked)}/>} label="ANM · solicitudes vigentes"/>
            </Stack>
            <StudyMap points={filtered} showTitles={showAnmTitles} showRequests={showAnmRequests} onMiningStatus={setMiningStatus}/>
            <Typography variant="caption" sx={{display:"block",mt:.6}}>Puntos verdes: ubicación municipal de referencia del proyecto. Polígonos ANM: estado catastral consultado por ventana del mapa; no acreditan actividad en campo ni impactos.</Typography>
            {miningStatus&&<Typography variant="caption" color="text.secondary" sx={{display:"block",mt:.3}}>{miningStatus}</Typography>}
          </Box>
          <Card variant="outlined" sx={{width:{xs:"100%",lg:400},maxHeight:400,overflow:"auto"}}><CardContent>
            <Typography variant="h6">Fichas técnicas · {filtered.length}</Typography>
            {!filtered.length&&<Typography color="text.secondary">No hay proyectos registrados para este filtro.</Typography>}
            {filtered.map(p=><Box key={p.id} sx={{py:1.5,borderBottom:"1px solid #ddd"}}>
              <Button onClick={()=>setSelected(selected===String(p.id)?"":String(p.id))}>{p.name}</Button>
              <Typography variant="body2">{p.sector} · {p.technology} · {p.phase}</Typography>
              {p.sourceKey&&<Typography variant="caption" color="text.secondary" sx={{display:"block"}}>Fuente {p.sourceKey} · registro {p.externalId||"sin código"} · recurso {p.resource||"sin dato"}</Typography>}
              <Typography variant="body2">{p.municipality}, {p.department}</Typography>
            </Box>)}
          </CardContent></Card>
        </Stack>
        {chosen&&<Card variant="outlined"><CardContent><Typography variant="h5">{chosen.name}</Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:"wrap",my:1}}><Chip label={"Potencia: "+fmt(chosen.capacityMw)+" MW"}/><Chip label={"Tensión de conexión: "+fmt(chosen.voltageKv)+" kV"}/><Chip label={"Área: "+fmt(chosen.footprintHa)+" ha"}/></Stack>
          {chosen.sourceKey&&<Typography variant="body2" color="text.secondary" sx={{mb:1}}>
            Registro UPME {chosen.externalId} · {chosen.generationType||"Tipo sin dato"} · {chosen.resource||"Recurso sin dato"}. Registro: {chosen.registeredOn?new Date(chosen.registeredOn).toLocaleDateString("es-CO",{timeZone:"UTC"}):"sin fecha"}; inicio de construcción: {chosen.constructionStartDate?new Date(chosen.constructionStartDate).toLocaleDateString("es-CO",{timeZone:"UTC"}):"sin dato"}; entrada en operación prevista: {chosen.operationDate?new Date(chosen.operationDate).toLocaleDateString("es-CO",{timeZone:"UTC"}):"sin dato"}; vigencia: {chosen.validUntil?new Date(chosen.validUntil).toLocaleDateString("es-CO",{timeZone:"UTC"}):"sin dato"}.
          </Typography>}
          <Button component="a" href={chosen.sourceUrl} target="_blank" rel="noreferrer">Fuente · {chosen.sourceDate}</Button>
          <Button onClick={()=>setTab(1)}>Ver mediciones ambientales</Button>
        </CardContent></Card>}
      </Stack>}
      {tab===1&&<Stack spacing={2}>
        <TextField select size="small" label="Proyecto" value={selected} onChange={e=>setSelected(e.target.value)} sx={{maxWidth:400}}>
          <MenuItem value="">Todos</MenuItem>{projects.map(p=><MenuItem key={p.id} value={String(p.id)}>{p.name}</MenuItem>)}
        </TextField>
        {!rows.length&&<Alert severity="info">No hay mediciones ambientales registradas para esta selección.</Alert>}
        {rows.map(o=><Card variant="outlined" key={o.id}><CardContent>
          <Chip size="small" label={o.component}/><Typography variant="h6" sx={{mt:1}}>{o.indicator}</Typography>
          <Typography variant="body2">{projects.find(p=>p.id===o.projectId)?.name} · {o.observedOn}</Typography>
          <Typography sx={{my:1}}>Medición {fmt(o.measuredValue)} {o.unit} · Línea base {fmt(o.baselineValue)} {o.unit}</Typography>
          {o.baselineValue!=null&&<Typography variant="body2">Variación absoluta {fmt(Number(o.measuredValue)-Number(o.baselineValue))} {o.unit}</Typography>}
          <Typography variant="body2" sx={{mt:1}}>Método: {o.method}</Typography><Button component="a" href={o.sourceUrl} target="_blank" rel="noreferrer">Consultar soporte</Button>
        </CardContent></Card>)}
        <Typography variant="caption">La variación compara valores registrados en la misma unidad. La atribución de impactos requiere análisis de contexto y metodología.</Typography>
      </Stack>}
      {tab===2&&<Stack spacing={2}>
        <Alert severity="info">Series del Sistema Interconectado Nacional. Son contexto operativo nacional y no mediciones ambientales de un proyecto.</Alert>
        {xmError&&<Alert severity="warning">{xmError}</Alert>}
        {series.map(s=><Card variant="outlined" key={s.metricId}><CardContent>
          <Typography variant="h6">{s.label}</Typography><Typography variant="body2" color="text.secondary">{s.date} · {s.unit} · XM</Typography>
          {s.values.length>1?<Box sx={{height:260,mt:2}}><Bar data={{labels:s.values.map(v=>v.period.replace("Hour","H")),datasets:[{label:s.unit,data:s.values.map(v=>v.value),backgroundColor:"#39775e"}]}} options={{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}}/></Box>:<Typography sx={{mt:1}}>{s.values.length?fmt(s.values[0].value)+" "+s.unit:"Sin datos publicados para el corte."}</Typography>}
        </CardContent></Card>)}
      </Stack>}
      {tab===3&&<Stack spacing={2}>
        <Typography variant="h5">Matriz de parámetros técnicos</Typography>
        {guide.map(([title,description])=><Card key={title} variant="outlined"><CardContent><Typography sx={{fontWeight:700}}>{title}</Typography><Typography variant="body2">{description}</Typography></CardContent></Card>)}
        <Typography variant="h5">Cálculos y criterios</Typography>
        <EngineeringCalculator/>
        <Card variant="outlined"><CardContent>
          <Typography sx={{fontWeight:700}}>Indicadores de impacto</Typography>
          <Typography variant="body2">Variación absoluta = medición − línea base. Intensidad hídrica = volumen captado / producción. Emisiones estimadas = energía consumida × factor de emisión documentado. Registra periodo, unidad, método y fuente antes de comparar.</Typography>
        </CardContent></Card>
        <Typography variant="body2">La evaluación requiere delimitar el área de influencia, caracterizar la línea base y contrastar mediciones por fase operativa. La coincidencia espacial por sí sola no demuestra causalidad.</Typography>
        <Typography variant="h5">Fuentes de consulta</Typography>
        {sources.map(([label,url])=><Button key={url} component="a" href={url} target="_blank" rel="noreferrer" sx={{justifyContent:"flex-start"}}>{label} ↗</Button>)}
        <Button variant="outlined" onClick={()=>window.print()}>Imprimir vista actual</Button>
      </Stack>}
      {tab===4&&editor&&<Box component="form" onSubmit={save} sx={{display:"grid",gap:2,maxWidth:720}}>
        <TextField select label="Tipo de registro" value={formKind} onChange={e=>{setFormKind(e.target.value as typeof formKind);setForm({});setMessage("")}}>
          <MenuItem value="project">Proyecto</MenuItem><MenuItem value="observation">Medición ambiental</MenuItem>
        </TextField>
        {formKind==="project"?<>
          {field("name","Nombre")}{select("sector","Sector",sectors)}{field("technology","Tecnología")}{field("phase","Fase")}
          {field("department","Departamento")}{field("municipality","Municipio")}
          {field("latitude","Latitud","number",false)}{field("longitude","Longitud","number",false)}
          {field("capacityMw","Potencia (MW)","number",false)}{field("voltageKv","Tensión de conexión (kV)","number",false)}{field("footprintHa","Área (ha)","number",false)}
          {field("sourceDate","Fecha de fuente","date")}
        </>:<>
          <TextField select required label="Proyecto" value={form.projectId||""} onChange={e=>setForm(v=>({...v,projectId:e.target.value}))}>{projects.map(p=><MenuItem key={p.id} value={String(p.id)}>{p.name}</MenuItem>)}</TextField>
          {select("component","Componente",components)}{field("indicator","Indicador")}{field("unit","Unidad")}
          {field("baselineValue","Línea base","number",false)}{field("measuredValue","Medición","number")}{field("observedOn","Fecha de medición","date")}{field("method","Método")}
        </>}
        {field("sourceUrl","URL del soporte","url")}
        <Button type="submit" variant="contained" disabled={busy}>Guardar registro</Button>
        {message&&<Alert severity="info">{message}</Alert>}
      </Box>}
    </Container>
  </Box>;
}
