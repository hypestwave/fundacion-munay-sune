"use client";
import {useMemo} from "react";
import {Accordion,AccordionDetails,AccordionSummary,Box,Chip,IconButton,Stack,Step,StepContent,StepLabel,Stepper,Tooltip,Typography} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import InfoOutlined from "@mui/icons-material/InfoOutlined";

type StageEvent={stage?:string|null;managementStatus?:string|null;plannedOn?:string|null;actualOn?:string|null;adminActDate?:string|null;adminActNumber?:string|null;isCompleted?:number|boolean|null;isLastStage?:number|boolean|null;sourceLabel?:string|null;sourceSheet?:string|null;sourceRow?:number|null};
type Community={stage?:string|null};
const fmt=(v:any)=>{if(!v)return"Sin fecha";const d=new Date(`${String(v).slice(0,10)}T12:00:00`);return Number.isNaN(+d)?String(v):new Intl.DateTimeFormat("es-CO",{dateStyle:"medium"}).format(d)};
const stageOrder=(value:string)=>{const match=value.match(/^E(\d{2})/i);return match?Number(match[1]):99};
const truthy=(value:any)=>value===true||value===1||value==="1";

export function StageStepper({events,communities}:{events:StageEvent[];communities:Community[]}){
  const {steps,active}=useMemo(()=>{
    const grouped=new Map<string,StageEvent[]>();
    for(const event of events){const name=String(event.stage||"").trim();if(name)grouped.set(name,[...(grouped.get(name)||[]),event]);}
    const counts=new Map<string,number>();for(const community of communities){const name=String(community.stage||"").trim();if(name)counts.set(name,(counts.get(name)||0)+1);}
    const current=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||events.find(event=>truthy(event.isLastStage))?.stage||"";
    if(current&&!grouped.has(current))grouped.set(current,[]);
    const items=[...grouped].map(([name,records])=>({name,records:records.sort((a,b)=>String(b.actualOn||b.plannedOn||"").localeCompare(String(a.actualOn||a.plannedOn||"")))})).sort((a,b)=>stageOrder(a.name)-stageOrder(b.name)||a.name.localeCompare(b.name,"es"));
    const index=items.findIndex(item=>item.name===current);
    return {steps:items,active:index};
  },[events,communities]);
  if(!steps.length)return <Typography variant="body2" color="text.secondary">Esta fuente no trae eventos de etapa desglosados.</Typography>;
  return <Box sx={{border:1,borderColor:"divider",borderRadius:2,p:{xs:1.2,sm:2},bgcolor:"background.paper"}}>
    <Stack direction={{xs:"column",sm:"row"}} sx={{justifyContent:"space-between",alignItems:{sm:"center"},gap:1,mb:1.4}}>
      <Box><Typography variant="subtitle2" sx={{fontWeight:700}}>Ruta de consulta previa</Typography><Typography variant="caption" color="text.secondary">Etapas en orden · {events.length} registros de seguimiento</Typography></Box>
      {active>=0&&<Tooltip arrow title="Etapa más reportada en las relaciones actuales entre este POA y sus comunidades. El historial puede contener etapas anteriores o registros repetidos."><Chip size="small" color="primary" variant="outlined" icon={<InfoOutlined/>} label={`Etapa actual: ${steps[active].name}`}/></Tooltip>}
    </Stack>
    <Stepper activeStep={active} orientation="vertical" sx={{"& .MuiStepLabel-label":{fontWeight:600},"& .MuiStepContent-root":{ml:1.5,pl:2,pb:1.5},"& .MuiStepConnector-line":{minHeight:15}}}>
      {steps.map((step,index)=>{const latest=step.records[0];const completed=index<active||step.records.some(record=>truthy(record.isCompleted));const tooltip=`Procedencia: ${latest?.sourceLabel||"sin especificar"}${latest?.sourceSheet?` · hoja ${latest.sourceSheet}`:""}${latest?.sourceRow?` · fila ${latest.sourceRow}`:""}`;
        return <Step key={step.name} completed={completed} expanded>
          <StepLabel optional={<Stack direction="row" spacing={.6} sx={{alignItems:"center",mt:.3,flexWrap:"wrap"}}><Typography variant="caption" color="text.secondary">{fmt(latest?.actualOn||latest?.plannedOn)}</Typography>{latest?.managementStatus&&<Chip size="small" variant="outlined" label={latest.managementStatus}/ >}{step.records.length>1&&<Chip size="small" label={`${step.records.length} registros`} variant="outlined"/>}</Stack>}>
            <Stack direction="row" spacing={.5} sx={{alignItems:"center",flexWrap:"wrap"}}><Typography variant="body2">{step.name}</Typography><Tooltip arrow title={tooltip}><IconButton size="small" aria-label={`Procedencia de ${step.name}`} sx={{p:.25}}><InfoOutlined sx={{fontSize:16}}/></IconButton></Tooltip></Stack>
          </StepLabel>
          <StepContent>
            {latest?.adminActNumber&&<Typography variant="caption" color="text.secondary">Acto administrativo: {latest.adminActNumber}{latest.adminActDate?` · ${fmt(latest.adminActDate)}`:""}</Typography>}
            {step.records.length>1&&<Accordion disableGutters elevation={0} sx={{mt:.5,bgcolor:"transparent","&:before":{display:"none"}}}><AccordionSummary expandIcon={<ExpandMoreRounded/>} sx={{px:0,minHeight:32,"& .MuiAccordionSummary-content":{my:.5}}}><Typography variant="caption">Ver los {step.records.length} registros de esta etapa</Typography></AccordionSummary><AccordionDetails sx={{px:0,pt:0}}><Stack spacing={.6}>{step.records.map((record,i)=><Stack key={`${record.sourceRow||i}-${i}`} direction="row" spacing={1} sx={{alignItems:"center",justifyContent:"space-between",borderTop:1,borderColor:"divider",pt:.6}}><Box><Typography variant="caption">{fmt(record.actualOn||record.plannedOn)} · {record.managementStatus||"Estado sin dato"}</Typography>{record.adminActNumber&&<Typography variant="caption" color="text.secondary" sx={{display:"block"}}>Acto {record.adminActNumber}{record.adminActDate?` · ${fmt(record.adminActDate)}`:""}</Typography>}</Box><Tooltip arrow title={`Procedencia: ${record.sourceLabel||"sin especificar"}${record.sourceSheet?` · hoja ${record.sourceSheet}`:""}${record.sourceRow?` · fila ${record.sourceRow}`:""}`}><IconButton size="small" aria-label="Detalle de procedencia"><InfoOutlined fontSize="small"/></IconButton></Tooltip></Stack>)}</Stack></AccordionDetails></Accordion>}
          </StepContent>
        </Step>;
      })}
    </Stepper>
  </Box>;
}
