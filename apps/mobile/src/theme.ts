/**
 * Tasarım belirteçleri — web temasının (app/globals.css) birebir karşılığı.
 *
 * Renkler sitede OKLCH ile yazılıydı; React Native o işlevi desteklemediği için aynı değerler
 * OKLab → sRGB dönüşümüyle hex'e çevrildi. Palet aynıdır: vurgu tek bir açıdan (accentH) türetilir,
 * üç palet vardır — açık · koyu · amoled.
 */

export type ThemeName = "light" | "dark" | "amoled";

export interface Palette {
  background: string;
  foreground: string;
  card: string;
  muted: string;
  mutedForeground: string;
  secondary: string;
  primary: string;
  primaryForeground: string;
  primaryHover: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  lineStrong: string;
  ring: string;
  sakura: string;
  mikan: string;
  success: string;
  bgDeep: string;
  surface3: string;
}

export const palettes: Record<ThemeName, Palette> = {
  light: {
    background: "#fdfdfe",
    foreground: "#111419",
    card: "#ffffff",
    muted: "#f1f2f5",
    mutedForeground: "#60646c",
    secondary: "#f2f3f7",
    primary: "#186ddf",
    primaryForeground: "#fdfdfd",
    primaryHover: "#005ece",
    accent: "#eaf1fa",
    accentForeground: "#173c70",
    destructive: "#d5322f",
    destructiveForeground: "#fcfcfc",
    border: "#e0e2e5",
    lineStrong: "#c9ccd1",
    ring: "#4885df",
    sakura: "#e1497a",
    mikan: "#e39420",
    success: "#1f8959",
    bgDeep: "#f5f6f8",
    surface3: "#e5e7eb",
  },
  dark: {
    background: "#0a0c0e",
    foreground: "#f5f6f8",
    card: "#121417",
    muted: "#1c1e22",
    mutedForeground: "#9fa2a9",
    secondary: "#1c1e22",
    primary: "#69a5fe",
    primaryForeground: "#0b0d13",
    primaryHover: "#78b5ff",
    accent: "#222832",
    accentForeground: "#c6e0ff",
    destructive: "#f05653",
    destructiveForeground: "#07090d",
    border: "#26282c",
    lineStrong: "#3a3d43",
    ring: "#70a6f5",
    sakura: "#f97096",
    mikan: "#f7ac4d",
    success: "#4ab67f",
    bgDeep: "#060709",
    surface3: "#24262a",
  },
  amoled: {
    background: "#000000",
    foreground: "#f5f6f8",
    card: "#050506",
    muted: "#121314",
    mutedForeground: "#9fa2a9",
    secondary: "#121314",
    primary: "#69a5fe",
    primaryForeground: "#0b0d13",
    primaryHover: "#78b5ff",
    accent: "#222832",
    accentForeground: "#c6e0ff",
    destructive: "#f05653",
    destructiveForeground: "#07090d",
    border: "#1d1e20",
    lineStrong: "#3a3d43",
    ring: "#70a6f5",
    sakura: "#f97096",
    mikan: "#f7ac4d",
    success: "#4ab67f",
    bgDeep: "#000000",
    surface3: "#191b1d",
  },
};

/** Web'deki --radius: 0.75rem ölçeği. */
export const radius = { sm: 6, field: 8, card: 12, sheet: 18, pill: 999 };

/** 4'lük boşluk ölçeği; bileşenler yalnızca bu adımları kullanır. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

export const font = {
  regular: "Geist-Regular",
  medium: "Geist-Medium",
  semibold: "Geist-SemiBold",
  bold: "Geist-Bold",
};

/** Tip ölçeği: gövde 16'ya yakın, en küçük etiket 11. Dokunma hedefi her yerde en az 44. */
export const type = {
  hero: { fontSize: 30, lineHeight: 34, letterSpacing: -0.9 },
  title: { fontSize: 22, lineHeight: 27, letterSpacing: -0.5 },
  section: { fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontSize: 15.5, lineHeight: 23, letterSpacing: -0.1 },
  small: { fontSize: 13.5, lineHeight: 19 },
  label: { fontSize: 11.5, lineHeight: 15, letterSpacing: 0.2 },
};

export const hit = 44;
