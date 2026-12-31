import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import banners from "./banner-manifest.json";

const artwork: Record<string, number> = {
  "/assets/bosque.webp": 4, "/assets/humedal.webp": 12,
  "/assets/biodiversidad.webp": 20, "/assets/fauna.webp": 28,
  "/assets/rio.webp": 36, "/assets/comunidad.webp": 44,
};

export function PageHero({ eyebrow, title, description, image = "/assets/bosque.webp", actions, compact = false }: { eyebrow: string; title: string; description: string; image?: string; actions?: ReactNode; compact?: boolean }) {
  const background = banners[artwork[image] ?? 0]?.image ?? image;
  const portrait = banners[((artwork[image] ?? 0) + 3) % banners.length]?.image ?? image;
  return <Box sx={{ position:"relative", isolation:"isolate", overflow:"hidden", minHeight:compact?180:{xs:200,md:220}, borderRadius:3, px:{xs:2.5,md:4}, py:{xs:3,md:4}, mb:2.5, display:"flex", alignItems:"flex-end", justifyContent:"space-between", flexWrap:"wrap", gap:2, color:"white", backgroundImage:`linear-gradient(90deg,rgba(15,43,34,.90),rgba(15,43,34,.65) 58%,rgba(15,43,34,.28)),url('${background}')`, backgroundPosition:"center", backgroundSize:"cover", boxShadow:"0 12px 35px rgba(25,49,39,.12)" }}>
    <Box aria-hidden sx={{ position:"absolute", right:0, top:0, bottom:0, width:120, opacity:.7, zIndex:-1, display:{xs:"none",xl:"block"}, backgroundImage:`linear-gradient(0deg,rgba(15,43,34,.35),transparent),url('${portrait}')`, backgroundSize:"cover", backgroundPosition:"center", borderLeft:"1px solid #ffffff55" }}/>
    <Box sx={{maxWidth:850}}><Typography variant="overline" sx={{color:"#d7e3d6",letterSpacing:1.4,fontWeight:700}}>{eyebrow}</Typography><Typography variant="h1" sx={{fontSize:{xs:30,sm:38,md:44},lineHeight:1.1,mt:.2,color:"white",overflowWrap:"anywhere"}}>{title}</Typography><Typography sx={{mt:1.1,maxWidth:760,color:"#f1f4ef",fontSize:{xs:14,sm:15.5},lineHeight:1.55}}>{description}</Typography></Box>
    {actions&&<Box sx={{width:{xs:"100%",sm:290},flexShrink:0}}>{actions}</Box>}
  </Box>;
}
