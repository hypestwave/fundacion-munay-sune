import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { ObservatoryProviders } from "./providers";
import { AnalyticsConsent } from "./observatorio/analytics-consent";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fundación Munay Sune | Observatorio en DD. HH.",
  description: "El Observatorio en DD. HH. Munay Sune reúne indicadores y fuentes para dar seguimiento al derecho de los pueblos indígenas a la consulta previa, libre e informada. También permite consultar registros de afectaciones y jurisprudencia relacionada.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body><AppRouterCacheProvider><ObservatoryProviders>{children}<AnalyticsConsent /></ObservatoryProviders></AppRouterCacheProvider></body></html>;
}
