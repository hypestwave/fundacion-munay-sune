"use client";
import { useState } from "react";
import Link from "next/link";
import { AppBar, Toolbar, Box, Typography, Button, Menu, MenuItem } from "@mui/material";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";

export function FoundationHeader({section,leading,children}:{section:string;leading?:React.ReactNode;children?:React.ReactNode}){
  const [anchor,setAnchor]=useState<HTMLElement|null>(null);
  return <AppBar position="sticky" color="inherit" elevation={0} sx={{zIndex:1201,bgcolor:"#fffefa",color:"#214a3d",borderBottom:"1px solid #dce3d7"}}>
    <Toolbar sx={{minHeight:"68px!important",gap:{xs:.75,sm:1.25},px:{xs:1.5,sm:2.5},flexWrap:"nowrap"}}>
      {leading}
      <Box component={Link} href="/index.html" sx={{display:"flex",alignItems:"center",gap:1.1,textDecoration:"none",color:"inherit",mr:"auto",minWidth:0}}>
        <Box sx={{width:36,height:36,flexShrink:0,borderRadius:"50%",display:"grid",placeItems:"center",bgcolor:"#e5ede2"}}>
          <svg viewBox="0 0 42 42" width="30" height="30" fill="none" aria-hidden="true"><path d="M21 36C10 28.5 8.3 19.3 11.7 11.4 19.7 13.4 26.9 20.8 21 36Z M21 36C32 28.5 33.7 19.3 30.3 11.4 22.3 13.4 15.1 20.8 21 36Z M21 36V18" stroke="currentColor" strokeWidth="1.5"/></svg>
        </Box>
        <Box sx={{minWidth:0}}><Typography sx={{fontWeight:750,lineHeight:1.15,fontSize:{xs:14,sm:16},whiteSpace:"nowrap"}}>Fundación Munay Sune</Typography>
          <Typography sx={{fontSize:12,color:"#526a5c",lineHeight:1.3}}>{section}</Typography></Box>
      </Box>
      <Button size="small" aria-label="Explorar módulos" aria-haspopup="menu" aria-expanded={!!anchor} onClick={e=>setAnchor(e.currentTarget)} startIcon={<ExploreOutlined/>} sx={{minWidth:0,whiteSpace:"nowrap", "& .MuiButton-startIcon":{mr:{xs:0,sm:1},ml:0}}}><Box component="span" sx={{display:{xs:"none",sm:"inline"}}}>Explorar</Box></Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={()=>setAnchor(null)}>
        <MenuItem component={Link} href="/observatorio" onClick={()=>setAnchor(null)}>Observatorio territorial</MenuItem>
        <MenuItem component={Link} href="/estudios/minero-energeticos" onClick={()=>setAnchor(null)}>Atlas minero-energético</MenuItem>
        <MenuItem component={Link} href="/index.html" onClick={()=>setAnchor(null)}>Sitio de la Fundación</MenuItem>
      </Menu>
      {children}
    </Toolbar>
  </AppBar>;
}
