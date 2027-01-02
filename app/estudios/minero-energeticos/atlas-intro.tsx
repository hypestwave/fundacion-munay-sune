"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowForwardRounded,
  BoltRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  CloseRounded,
  MenuBookRounded,
  PublicRounded,
  WaterDropRounded,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  IconButton,
  Typography,
} from "@mui/material";

export type AtlasIntroAction = "layers" | "sources" | "timeline";

type Slide = {
  eyebrow: string;
  title: string;
  body: string;
  tips: string[];
  image: string;
  icon: ReactNode;
  action?: AtlasIntroAction;
  actionLabel?: string;
};

const slides: Slide[] = [
  {
    eyebrow: "Atlas Mineroenergético de Colombia",
    title: "Un mapa pedagógico de energía, minería y territorio",
    body: "Reúne en una misma lectura la operación eléctrica XM/SIMEM, los proyectos UPME, el catastro minero ANM y las estaciones IDEAM. Cada capa conserva su fuente, corte, unidad y nivel de precisión espacial.",
    tips: [
      "Al iniciar verás plantas eléctricas georreferenciadas y 53 proyectos UPME con referencia municipal.",
      "Usa Capas para activar minería, estaciones IDEAM, etiquetas y la red eléctrica.",
      "Los datos se presentan para estudio y no sustituyen licenciamiento, operación ni mediciones de campo.",
    ],
    image: "/assets/bosque.webp",
    icon: <PublicRounded />,
    action: "layers",
    actionLabel: "Ver capas del atlas",
  },
  {
    eyebrow: "Operación eléctrica",
    title: "Generación, precio, embalses y energía no atendida",
    body: "El timeline cubre siete días y 24 horas en hora de Bogotá. Las métricas y el gráfico responden a la hora seleccionada; los marcadores con ilustración representan plantas XM/SIMEM cuya ubicación cartográfica está curada.",
    tips: [
      "El atlas recibe 740 recursos en los totales, pero solo las plantas con coordenada verificada o aproximada se dibujan.",
      "Las plantas sin coordenada siguen contando en generación, capacidad y series.",
      "Haz clic en una planta para ver su serie horaria y capacidad.",
    ],
    image: "/assets/rio.webp",
    icon: <BoltRounded />,
    action: "timeline",
    actionLabel: "Explorar timeline",
  },
  {
    eyebrow: "Proyectos de generación · UPME",
    title: "Un proyecto registrado no es una planta generando hoy",
    body: "Los círculos violetas representan el Registro de Proyectos de Generación de la UPME. Cuando no hay coordenada propia, se ubican en la cabecera municipal como referencia territorial.",
    tips: [
      "El tamaño del círculo sugiere la capacidad registrada en MW; el borde punteado distingue fases tempranas.",
      "Al hacer clic encontrarás fase, tecnología, fechas y, cuando existe coincidencia por nombre, generación XM/SIMEM vigente.",
      "La coincidencia con XM es orientativa: UPME y XM no comparten un identificador estable en esta integración.",
    ],
    image: "/assets/comunidad.webp",
    icon: <BoltRounded />,
  },
  {
    eyebrow: "Catastro minero · ANM",
    title: "Burbujas municipales y polígonos catastrales",
    body: "La capa inicial agrega títulos y solicitudes por municipio para ofrecer una lectura nacional. Al acercar el mapa (zoom 6,5 o más) puedes activar los polígonos reales del servicio ANM por ventana visible.",
    tips: [
      "Una burbuja es un agregado municipal, no la ubicación exacta de una mina o título.",
      "Un expediente con varios municipios puede contarse en más de una burbuja.",
      "El catastro informa derechos y solicitudes; no demuestra actividad productiva, cumplimiento ambiental ni impacto territorial.",
    ],
    image: "/assets/biodiversidad.webp",
    icon: <PublicRounded />,
    action: "layers",
    actionLabel: "Activar capas mineras",
  },
  {
    eyebrow: "Hidrometeorología · IDEAM",
    title: "Observación puntual: sin interpolaciones",
    body: "Las estaciones IDEAM se consultan por ventana al acercar el mapa. La precipitación se presenta como agregado diario en milímetros a partir de lecturas de alta frecuencia.",
    tips: [
      "Cada estación es un punto de observación y no representa la lluvia de todo un proyecto o cuenca.",
      "Los días sin dato se muestran como huecos; no se rellenan ni se interpolan.",
      "La ficha muestra número de lecturas, primera y última muestra, unidad y advertencias de calidad.",
    ],
    image: "/assets/humedal.webp",
    icon: <WaterDropRounded />,
  },
  {
    eyebrow: "Metodología y fuentes",
    title: "Lee cada cifra con su escala, fecha y incertidumbre",
    body: "XM/SIMEM describen operación del sistema; UPME proyectos; ANM catastro; IDEAM hidrometeorología. La sección Datos explica unidades, conversiones, límites y enlaces originales.",
    tips: [
      "La generación XM pasa de kWh a potencia media horaria en MW; la precipitación IDEAM se agrega a mm/día.",
      "Las ubicaciones municipales son aproximaciones y se etiquetan como tales.",
      "Los datos pueden ser corregidos por la fuente; las sincronizaciones guardan hash, fecha de corte y estado.",
    ],
    image: "/assets/bosque.webp",
    icon: <MenuBookRounded />,
    action: "sources",
    actionLabel: "Abrir datos y metodología",
  },
];

export function AtlasIntro({
  open,
  onClose,
  onAction,
}: {
  open: boolean;
  onClose: () => void;
  onAction: (action: AtlasIntroAction) => void;
}) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);
  const slide = slides[index];
  const last = index === slides.length - 1;

  const next = () => setIndex((current) => Math.min(slides.length - 1, current + 1));
  const previous = () => setIndex((current) => Math.max(0, current - 1));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="atlas-intro-title"
      slotProps={{ paper: { sx: { maxHeight: "94dvh", display: "flex" } } }}
    >
      <DialogTitle sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, pb: 1 }}>
        <Box>
          <Typography variant="overline" color="primary.main" sx={{ fontWeight: 700, letterSpacing: 0.8 }}>
            Recorrido del atlas · {index + 1} de {slides.length}
          </Typography>
          <Typography id="atlas-intro-title" sx={{ fontFamily: "Georgia, serif", fontSize: { xs: 23, sm: 29 }, lineHeight: 1.15 }}>
            Cómo leer el Atlas Mineroenergético
          </Typography>
        </Box>
        <IconButton aria-label="Cerrar recorrido" onClick={onClose}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "8px!important" }}>
        <Fade key={index} in timeout={260}>
          <Box>
            <Box
              sx={{
                position: "relative",
                minHeight: { xs: 250, sm: 360 },
                borderRadius: 3,
                overflow: "hidden",
                color: "white",
                backgroundImage: `linear-gradient(90deg,rgba(12,35,29,.94) 0%,rgba(12,35,29,.72) 54%,rgba(12,35,29,.28) 100%),url(${slide.image})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                alignItems: "flex-end",
                p: { xs: 2.2, sm: 4 },
              }}
            >
              <Box sx={{ maxWidth: 650 }}>
                <Box
                  sx={{
                    width: 52,
                    height: 52,
                    mb: 1.5,
                    borderRadius: 2,
                    display: "grid",
                    placeItems: "center",
                    bgcolor: "rgba(255,255,255,.14)",
                    backdropFilter: "blur(8px)",
                    "& svg": { fontSize: 29 },
                  }}
                >
                  {slide.icon}
                </Box>
                <Typography variant="overline" sx={{ color: "#dce8d7", fontWeight: 700 }}>
                  {slide.eyebrow}
                </Typography>
                <Typography variant="h4" sx={{ fontFamily: "Georgia,serif", fontSize: { xs: 27, sm: 38 }, lineHeight: 1.08 }}>
                  {slide.title}
                </Typography>
                <Typography sx={{ mt: 1.2, maxWidth: 620, color: "#f3f5ee", fontSize: { xs: 14.5, sm: 16 }, lineHeight: 1.65 }}>
                  {slide.body}
                </Typography>
                {slide.action && slide.actionLabel && (
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardRounded />}
                    onClick={() => {
                      onAction(slide.action!);
                      onClose();
                    }}
                    sx={{ mt: 2, bgcolor: "#f2efe6", color: "#183c32", "&:hover": { bgcolor: "white" } }}
                  >
                    {slide.actionLabel}
                  </Button>
                )}
              </Box>
            </Box>
            <Box component="ul" sx={{ m: "14px 0 0", pl: 2.2, display: "grid", gap: 0.8 }}>
              {slide.tips.map((tip) => (
                <Typography component="li" key={tip} variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                  {tip}
                </Typography>
              ))}
            </Box>
          </Box>
        </Fade>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2.2, justifyContent: "space-between", alignItems: "center" }}>
        <Button onClick={onClose}>Saltar recorrido</Button>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>
            {index + 1}/{slides.length}
          </Typography>
          <IconButton aria-label="Diapositiva anterior" disabled={index === 0} onClick={previous}>
            <ChevronLeftRounded />
          </IconButton>
          <IconButton aria-label="Diapositiva siguiente" disabled={last} onClick={next}>
            <ChevronRightRounded />
          </IconButton>
          {last && (
            <Button variant="contained" onClick={onClose} sx={{ ml: 1 }}>
              Empezar
            </Button>
          )}
        </Box>
      </DialogActions>
    </Dialog>
  );
}
