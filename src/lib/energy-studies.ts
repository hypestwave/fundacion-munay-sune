import { z } from "zod";

export const sectors = ["Minería","Hidrocarburos","Generación eléctrica","Transmisión","Infraestructura asociada"] as const;
export const components = ["Agua","Aire","Suelo","Ruido","Biodiversidad","Energía","Residuos","Emisiones"] as const;
const source = z.string().url().max(1000).refine(v => /^https?:\/\//i.test(v), "Usa una URL HTTP o HTTPS.");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v);
const positive = z.number().nonnegative().finite().nullable().optional();
export const projectInput = z.object({
  name:z.string().trim().min(3).max(220), sector:z.enum(sectors), technology:z.string().trim().min(2).max(120),
  phase:z.string().trim().min(2).max(80), department:z.string().trim().min(2).max(120), municipality:z.string().trim().min(2).max(120),
  latitude:z.number().min(-90).max(90).nullable().optional(), longitude:z.number().min(-180).max(180).nullable().optional(),
  capacityMw:positive, voltageKv:positive, footprintHa:positive, sourceUrl:source, sourceDate:date,
}).refine(v => (v.latitude == null) === (v.longitude == null), "Las coordenadas deben formar un par.");
export const observationInput = z.object({
  projectId:z.number().int().positive(), component:z.enum(components), indicator:z.string().trim().min(2).max(120),
  unit:z.string().trim().min(1).max(40), baselineValue:z.number().finite().nullable().optional(),
  measuredValue:z.number().finite(), observedOn:date, method:z.string().trim().min(3).max(2000), sourceUrl:source,
});
