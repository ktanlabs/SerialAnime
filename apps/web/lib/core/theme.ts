/**
 * Tema seçenekleri. Durum yönetimi `next-themes` ile yapılır (bkz. components/theme/ThemeProvider.tsx):
 * kütüphane <html data-theme="..."> özniteliğini ilk boyamadan önce yazar, sistem tercihini izler ve
 * seçimi localStorage'da saklar. Bu dosya yalnızca seçenekleri ve etiketleri tanımlar.
 */

export const THEME_STORAGE_KEY = "serialanime-theme";

export const THEME_CHOICES = ["system", "light", "dark", "amoled"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type ResolvedTheme = "light" | "dark" | "amoled";

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "Sistem",
  light: "Açık",
  dark: "Koyu",
  amoled: "AMOLED",
};

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === "string" && (THEME_CHOICES as readonly string[]).includes(value);
}
