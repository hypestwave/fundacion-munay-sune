"use client";
import { Box } from "@mui/material";
import manifest from "./banner-manifest.json";

export function TerritoryBanner({ index = 0, vertical = false }: { index?: number; vertical?: boolean }) {
  const entry = manifest[index % manifest.length];
  if (!entry) return null;
  return <Box role="img" aria-label="Paisaje y contexto cultural de referencia" sx={{
    width: "100%", height: vertical ? { xs: 160, md: 300 } : { xs: 120, md: 180 },
    borderRadius: 2.5, overflow: "hidden", flexShrink: 0,
    backgroundImage: `linear-gradient(0deg,rgba(24,60,50,.2),transparent 65%),url('${entry.image}')`,
    backgroundSize: "cover", backgroundPosition: "center", bgcolor: "#dce4d8",
  }}/>;
}
