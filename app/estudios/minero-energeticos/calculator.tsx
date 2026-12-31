"use client";
import { useState } from "react";
import { Alert, Card, CardContent, Stack, TextField, Typography } from "@mui/material";
export function EngineeringCalculator(){
  const [voltage,setVoltage]=useState("");
  const [current,setCurrent]=useState("");
  const [factor,setFactor]=useState("");
  const [hours,setHours]=useState("");
  const valid=[voltage,current,factor,hours].every(v=>v.trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=0)&&Number(factor)<=1&&Number(hours)<=24;
  const power=Math.sqrt(3)*Number(voltage)*Number(current)*Number(factor);
  const format=(n:number)=>n.toLocaleString("es-CO",{maximumFractionDigits:2});
  return <Card variant="outlined"><CardContent><Stack spacing={2}>
    <Typography variant="h6">Cálculo eléctrico de referencia</Typography>
    <Typography variant="body2">Sistema trifásico equilibrado. P = √3 · V línea · I · cos φ. Con V en kV e I en A, P se expresa en kW. E = P · t para potencia constante.</Typography>
    <TextField size="small" type="number" label="Tensión de línea (kV)" value={voltage} onChange={e=>setVoltage(e.target.value)}/>
    <TextField size="small" type="number" label="Corriente de línea (A)" value={current} onChange={e=>setCurrent(e.target.value)}/>
    <TextField size="small" type="number" label="Factor de potencia (0–1)" value={factor} onChange={e=>setFactor(e.target.value)} slotProps={{htmlInput:{step:"any",min:0,max:1}}}/>
    <TextField size="small" type="number" label="Horas de operación (0–24)" value={hours} onChange={e=>setHours(e.target.value)} slotProps={{htmlInput:{step:"any",min:0,max:24}}}/>
    {valid&&<Alert severity="info">Potencia activa {format(power)} kW · Energía {format(power*Number(hours))} kWh</Alert>}
    <Typography variant="caption">Estimación idealizada. Para evaluación ambiental utiliza mediciones temporales, pérdidas y factores de emisión documentados.</Typography>
  </Stack></CardContent></Card>;
}
