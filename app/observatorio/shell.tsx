"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppBar, Box, Drawer, Toolbar, Typography, List, ListItemButton, ListItemIcon, ListItemText, Divider, IconButton, Tooltip, Chip } from "@mui/material";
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
  { href: "/observatorio/reportes", label: "Reportes territoriales", icon: <AssessmentRounded /> },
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
    const previousZoom = document.documentElement.style.zoom;
    document.documentElement.style.zoom = "80%";
    return () => { document.documentElement.style.zoom = previousZoom; };
  }, []);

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
    <Box sx={{ px: 2.4, py: 2.2 }}>
      <Typography variant="overline" color="text.secondary">Fundación</Typography>
      <Typography variant="h6" sx={{ fontFamily: "Georgia,serif", lineHeight: 1.1 }}>Munay Sune</Typography>
      <Typography variant="caption" color="text.secondary">Observatorio territorial</Typography>
    </Box>
    <Divider />
    <List sx={{ px: 1, py: 1.5 }}>
      {visibleNav.map((item) => {
        const active = path === item.href || (item.href !== "/observatorio" && path.startsWith(item.href));
        return <ListItemButton key={item.href} component={Link} href={item.href} selected={active} onClick={() => setOpen(false)} sx={{ borderRadius: 2, my: .35, "&.Mui-selected": { bgcolor: "#e8eee7", color: "primary.dark" } }}>
          <ListItemIcon sx={{ minWidth: 40, color: active ? "primary.main" : "text.secondary" }}>{item.icon}</ListItemIcon>
          <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: active ? 700 : 550 } } }} />
        </ListItemButton>;
      })}
    </List>
    <Divider />
    <Box sx={{ px: 2, py: 1.5 }}><Typography variant="caption" color="text.secondary">La información territorial se muestra con el nivel de precisión y la fuente registrados.</Typography></Box>
  </>;

  return <Box sx={{ minHeight: "100vh" }}>
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: "1px solid #e6e3d9", zIndex: 1201 }}>
      <Toolbar sx={{ gap: 1.25, minHeight: "68px!important" }}>
        <IconButton onClick={() => setOpen(true)} sx={{ display: { md: "none" } }} aria-label="Abrir menú"><MenuRounded /></IconButton>
        <Box component={Link} href="/index.html" sx={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 1.2, mr: "auto" }}>
          <Box sx={{ width: 35, height: 35, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "#e9eee6", color: "primary.main", fontFamily: "Georgia", fontSize: 20 }}>M</Box>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 750, lineHeight: 1.15 }}>Fundación Munay Sune</Typography><Typography variant="caption" color="text.secondary">Observatorio</Typography></Box>
        </Box>
        <Chip size="small" label="Datos con fuente" variant="outlined" sx={{ display: { xs: "none", sm: "flex" }, borderColor: "#c8d4c7", color: "primary.dark" }} />

        {role === "ADMIN" && email.toLowerCase()==="darioalejandrovv@gmail.com" && <AdminInbox />}
        <Tooltip title="Acceso institucional"><IconButton component={Link} href="/observatorio/acceso" aria-label="Acceso institucional"><LoginRounded /></IconButton></Tooltip>
      </Toolbar>
    </AppBar>
    <Drawer variant="permanent" sx={{ display: { xs: "none", md: "block" }, width, flexShrink: 0, "& .MuiDrawer-paper": { width, top: 68, height: "calc(100vh - 68px)", boxSizing: "border-box", borderRight: "1px solid #e6e3d9", bgcolor: "#fbfaf5" } }}>{list}</Drawer>
    <Drawer variant="temporary" open={open} onClose={() => setOpen(false)} sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { width } }}>{list}</Drawer>
    <Box component="main" sx={{ ml: { xs: 0, md: `${width}px` }, minHeight: "calc(100dvh - 68px)", position:"relative" }}>{children}<Box sx={{position:"fixed",right:20,bottom:20,zIndex:1500,bgcolor:"background.paper",borderRadius:99,boxShadow:4}}><Tooltip title="Ayuda del módulo"><Box><HelpCurtain/></Box></Tooltip></Box></Box>
  </Box>;
}
