import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { ObservatoryProviders } from "./providers";
import { AnalyticsConsent } from "./observatorio/analytics-consent";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fundación Munay Sune | Observatorio",
  description: "Observatorio de proyectos, obras y actividades vinculados con la consulta previa y los derechos de los pueblos étnicos.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body><AppRouterCacheProvider><ObservatoryProviders>{children}<AnalyticsConsent /></ObservatoryProviders></AppRouterCacheProvider></body></html>;
}
