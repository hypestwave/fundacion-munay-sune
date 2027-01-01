"use client";
import { useState } from "react";
import Link from "next/link";
import { AppBar, Toolbar, Box, Typography, Button, Menu, MenuItem, Divider } from "@mui/material";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";

export function FoundationHeader({section,leading,children}:{section:string;leading?:React.ReactNode;children?:React.ReactNode}){
  const [anchor,setAnchor]=useState<HTMLElement|null>(null);
  return <AppBar position="sticky" color="inherit" elevation={0} sx={{zIndex:1201,bgcolor:"#fffefa",color:"#214a3d",borderBottom:"1px solid #dce3d7"}}>
    <Toolbar sx={{minHeight:"68px!important",gap:{xs:.75,sm:1.25},px:{xs:1.5,sm:2.5},flexWrap:"nowrap"}}>
      {leading}
      <Box component={Link} href="/index.html" sx={{display:"flex",alignItems:"center",gap:1.1,textDecoration:"none",color:"inherit",mr:"auto",minWidth:0}}>
        <Box sx={{width:36,height:36,flexShrink:0,borderRadius:"50%",display:"grid",placeItems:"center",bgcolor:"#e5ede2"}}>
          <svg viewBox="0 0 48 48" width="32" height="32" fill="none" aria-hidden="true"><path d="M24 20 11 10M24 20l12-13M24 20l3 16M24 20 8 26M24 20l16 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="24" cy="20" r="3.6" fill="#c87550" stroke="currentColor" strokeWidth="1.4"/><path d="M24 3v5M7 34h34" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><text x="24" y="45" textAnchor="middle" fill="currentColor" fontFamily="Arial,sans-serif" fontSize="8" fontWeight="700">FMS</text></svg>
        </Box>
        <Box sx={{minWidth:0}}><Typography sx={{fontWeight:750,lineHeight:1.15,fontSize:{xs:14,sm:16},whiteSpace:"nowrap"}}>Fundación Munay Sune</Typography>
          <Typography sx={{fontSize:12,color:"#526a5c",lineHeight:1.3}}>{section}</Typography></Box>
      </Box>
      <Box component="nav" aria-label="Navegación principal" sx={{display:{xs:"none",md:"flex"},alignItems:"center",gap:.15,whiteSpace:"nowrap"}}>
        {[["Observatorio en DD. HH.","/observatorio"],["Atlas Mineroenergético","/estudios/minero-energeticos"]].map(([label,href])=><Button key={href} component={Link} href={href} size="small" sx={{px:.8,fontSize:12,color:"#214a3d"}}>{label}</Button>)}
      </Box>
      <Button size="small" aria-label="Explorar módulos" aria-haspopup="menu" aria-expanded={!!anchor} onClick={e=>setAnchor(e.currentTarget)} startIcon={<ExploreOutlined/>} sx={{display:{xs:"inline-flex",md:"none"},minWidth:0,whiteSpace:"nowrap", "& .MuiButton-startIcon":{mr:{xs:0,sm:1},ml:0}}}><Box component="span">Explorar</Box></Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={()=>setAnchor(null)}>
        <MenuItem component={Link} href="/observatorio" onClick={()=>setAnchor(null)}>Observatorio en DD. HH.</MenuItem>
        <MenuItem component={Link} href="/estudios/minero-energeticos" onClick={()=>setAnchor(null)}>Atlas Mineroenergético</MenuItem>
        <Divider/>
        {[["Inicio","/index.html"],["Fundación","/fundacion.html"],["Enfoque","/enfoque.html"],["Líneas de trabajo","/lineas.html"],["Proyectos","/proyectos.html"]].map(([label,href])=><MenuItem key={href} component={Link} href={href} onClick={()=>setAnchor(null)}>{label}</MenuItem>)}
      </Menu>
      {children}
    </Toolbar>
  </AppBar>;
}
