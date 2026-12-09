/**
 * Tema seçenekleri — iki tema (açık, koyu) ve sistem tercihi.
 * Durum yönetimi `next-themes` ile yapılır (bkz. components/theme/ThemeProvider.tsx):
 * kütüphane <html data-theme="..."> özniteliğini ilk boyamadan önce yazar ve seçimi saklar.
 */

export const THEME_STORAGE_KEY = "serialanime-theme";

export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type ResolvedTheme = "light" | "dark";

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "Sistem",
  light: "Açık",
  dark: "Koyu",
};

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === "string" && (THEME_CHOICES as readonly string[]).includes(value);
}
