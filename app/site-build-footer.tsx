"use client";
import { useEffect, useState } from "react";
import { Box, Link, Typography } from "@mui/material";
type Build={version:string;commit:string;deploymentUrl:string;productionUrl:string};
const fallback:Build={version:"1.0.0",commit:process.env.NEXT_PUBLIC_VERCEL_COMMIT_SHA||"local",deploymentUrl:"https://fundacion-munay-sune.vercel.app",productionUrl:"https://fundacion-munay-sune.vercel.app"};
export function SiteBuildFooter({withSidebar=true}:{withSidebar?:boolean}){
  const [build,setBuild]=useState(fallback);
  useEffect(()=>{fetch("/api/deploy-info").then(r=>r.ok?r.json():null).then(v=>{if(v)setBuild(v)}).catch(()=>{})},[]);
  return <Box component="footer" sx={{px:{xs:2,md:3},py:1.25,ml:withSidebar?{xs:0,md:"248px"}:0,display:"flex",justifyContent:"flex-end",gap:1,flexWrap:"wrap",bgcolor:"#f4f2e9",borderTop:"1px solid #dce3d7"}}>
    <Typography variant="caption" color="text.secondary">FMS · v{build.version} · {build.commit}</Typography>
    <Link variant="caption" href={build.deploymentUrl} target="_blank" rel="noreferrer">Despliegue Vercel ↗</Link>
    <Link variant="caption" href={build.productionUrl} target="_blank" rel="noreferrer">Sitio de producción ↗</Link>
  </Box>;
}
