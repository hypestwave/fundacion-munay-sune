import type { Metadata } from "next";
import { EnergyAtlas } from "./atlas";

const atlasUrl = "https://fundacion-munay-sune.vercel.app/estudios/minero-energeticos";
const title = "Atlas Mineroenergético de Colombia | Fundación Munay Sune";
const description =
  "Mapa interactivo y pedagógico de recursos mineroenergéticos de Colombia: generación eléctrica XM/SIMEM, proyectos UPME, catastro minero ANM, estaciones IDEAM, embalses, precios y energía no atendida.";

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL("https://fundacion-munay-sune.vercel.app"),
  alternates: { canonical: atlasUrl },
  openGraph: {
    title,
    description,
    url: atlasUrl,
    siteName: "Fundación Munay Sune",
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function Page() {
  return <EnergyAtlas />;
}
