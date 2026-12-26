"use client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
const theme = createTheme({
  palette: { mode: "light", primary: { main: "#214a3d", dark: "#15342c", light: "#5c836a" }, secondary: { main: "#c87550" }, background: { default: "#f4f2e9", paper: "#fffefa" }, success: { main: "#557b61" }, warning: { main: "#be8740" } },
  shape: { borderRadius: 12 }, typography: { fontFamily: "Inter, 'Segoe UI', Arial, sans-serif", h1: { fontFamily: "Georgia, serif", fontWeight: 500 }, h2: { fontFamily: "Georgia, serif", fontWeight: 500 }, h3: { fontFamily: "Georgia, serif", fontWeight: 500 }, button: { textTransform: "none", fontWeight: 650 } },
  components: { MuiCard: { styleOverrides: { root: { border: "1px solid #e5e3d9", boxShadow: "0 5px 22px rgba(31,57,46,.045)" } } }, MuiButton: { defaultProps: { disableElevation: true } } },
});
export function ObservatoryProviders({ children }: { children: React.ReactNode }) { return <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>; }
