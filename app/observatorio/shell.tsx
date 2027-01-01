"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, IconButton, Tooltip, Chip } from "@mui/material";
import { FoundationHeader } from "../foundation-header";
import { SiteBuildFooter } from "../site-build-footer";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import MapRounded from "@mui/icons-material/MapRounded";
import GavelRounded from "@mui/icons-material/GavelRounded";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import LibraryBooksRounded from "@mui/icons-material/LibraryBooksRounded";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import UploadFileRounded from "@mui/icons-material/UploadFileRounded";
import StorageRounded from "@mui/icons-material/StorageRounded";
import LoginRounded from "@mui/icons-material/LoginRounded";
import ApiRounded from "@mui/icons-material/ApiRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import { HelpCurtain } from "./help-curtain";
import { AdminInbox } from "./admin-inbox";

const width = 248;
const nav = [
  { href: "/observatorio", label: "Resumen", icon: <DashboardRounded /> },
  { href: "/observatorio/poas", label: "Proyectos, Obras y Actividades (POA)", icon: <MapRounded /> },
  { href: "/observatorio/reportes", label: "Reportes y novedades", icon: <AssessmentRounded /> },
  { href: "/observatorio/agenda", label: "Agenda legislativa", icon: <AccountBalanceRounded /> },
  { href: "/observatorio/normas", label: "Normas y jurisprudencia", icon: <GavelRounded /> },
  { href: "/observatorio/publicaciones", label: "Boletines y biblioteca", icon: <LibraryBooksRounded /> },
  { href: "/api/docs", label: "API y Swagger", icon: <ApiRounded /> },
  { href: "/observatorio/fuentes", label: "Fuentes e integraciones", icon: <StorageRounded />, adminOnly: true },
  { href: "/observatorio/cargas", label: "Carga y validación ETL", icon: <UploadFileRounded />, adminOnly: true },
];

type MeResponse = { user: null | { role: string; email?:string; displayName?: string } };

export function ObservatoryShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [email,setEmail]=useState("");
  const visibleNav = useMemo(() => nav.filter((item) => !item.adminOnly || role === "ADMIN"), [role]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as MeResponse;
      })
      .then((result) => {setRole(result?.user?.role ?? null);setEmail(result?.user?.email??"")})
      .catch(() => setRole(null));
    return () => controller.abort();
  }, [path]);

  const list = <>
    <List sx={{ px: 1, py: 1.5 }}>
      {visibleNav.map((item) => {
        const active = path === item.href || (item.href !== "/observatorio" && path.startsWith(item.href));
        return <ListItemButton key={item.href} component={Link} href={item.href} selected={active} onClick={() => setOpen(false)} sx={{ borderRadius: 2, my: .35, "&.Mui-selected": { bgcolor: "#e8eee7", color: "primary.dark" } }}>
          <ListItemIcon sx={{ minWidth: 40, color: active ? "primary.main" : "text.secondary" }}>{item.icon}</ListItemIcon>
          <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: active ? 700 : 550 } } }} />
        </ListItemButton>;
      })}
    </List>
  </>;

  return <Box sx={{ minHeight: "100vh" }}>
    <FoundationHeader section="Observatorio en DD. HH." leading={<IconButton onClick={() => setOpen(true)} sx={{ display: { md: "none" } }} aria-label="Abrir menú"><MenuRounded /></IconButton>}>
        <Chip size="small" label="Datos con fuente" variant="outlined" sx={{ display: { xs: "none", sm: "flex" }, borderColor: "#c8d4c7", color: "primary.dark" }} />

        {role === "ADMIN" && email.toLowerCase()==="darioalejandrovv@gmail.com" && <AdminInbox />}
        <Tooltip title="Acceso institucional"><IconButton component={Link} href="/observatorio/acceso" aria-label="Acceso institucional"><LoginRounded /></IconButton></Tooltip>
    </FoundationHeader>
    <Box sx={{zoom:.8}}>
    <Drawer variant="permanent" sx={{ display: { xs: "none", md: "block" }, width, flexShrink: 0, "& .MuiDrawer-paper": { width, top: 85, height: "calc(125vh - 85px)", boxSizing: "border-box", borderRight: "1px solid #e6e3d9", bgcolor: "#fbfaf5" } }}>{list}</Drawer>
    <Drawer variant="temporary" open={open} onClose={() => setOpen(false)} sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { width } }}>{list}</Drawer>
    <Box component="main" sx={{ ml: { xs: 0, md: `${width}px` }, minHeight: "calc(125dvh - 85px)", position:"relative" }}>{children}<Box sx={{position:"fixed",right:20,bottom:20,zIndex:1500,bgcolor:"background.paper",borderRadius:99,boxShadow:4}}><Tooltip title="Ayuda del módulo"><Box><HelpCurtain/></Box></Tooltip></Box></Box>
    <SiteBuildFooter/>
    </Box>
  </Box>;
}
