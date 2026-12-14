/**
 * Tema seçenekleri — iki tema (açık, koyu) ve sistem tercihi.
 * Durum yönetimi `next-themes` ile yapılır (bkz. components/theme/ThemeProvider.tsx):
 * kütüphane <html data-theme="..."> özniteliğini ilk boyamadan önce yazar ve seçimi saklar.
 *
 * Tema üzerine iki kişiselleştirme katmanı eklenir; ikisi de `<html>` özniteliğidir ve
 * ilk boyamadan önce yazılır (bkz. `themeExtrasScript`):
 *  - `data-accent`  → vurgu rengi (--accent-h / --accent-l / --accent-c),
 *  - `data-surface` → yüzey seçeneği ("oled" = tam siyah).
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

/* ------------------------------------------------------------------ vurgu rengi */

export const ACCENT_STORAGE_KEY = "serialanime-accent";
export const SURFACE_STORAGE_KEY = "serialanime-surface";

export const ACCENT_CHOICES = ["okyanus", "sakura", "orman", "mor", "mercan", "turkuaz"] as const;
export type AccentChoice = (typeof ACCENT_CHOICES)[number];

export const DEFAULT_ACCENT: AccentChoice = "okyanus";

export const ACCENT_LABELS: Record<AccentChoice, string> = {
  okyanus: "Okyanus",
  sakura: "Sakura",
  orman: "Orman",
  mor: "Mor",
  mercan: "Mercan",
  turkuaz: "Turkuaz",
};

/** Ayar ekranındaki renk pulu: globals.css'teki aynı değerin görsel karşılığı. */
export const ACCENT_SWATCHES: Record<AccentChoice, string> = {
  okyanus: "oklch(0.55 0.16 250)",
  sakura: "oklch(0.6 0.18 355)",
  orman: "oklch(0.56 0.14 155)",
  mor: "oklch(0.56 0.2 300)",
  mercan: "oklch(0.62 0.19 30)",
  turkuaz: "oklch(0.62 0.12 200)",
};

export function isAccentChoice(value: unknown): value is AccentChoice {
  return typeof value === "string" && (ACCENT_CHOICES as readonly string[]).includes(value);
}

/** Tam siyah yüzey: OLED ekranlarda pil tüketimini azaltır, kenarları kaybettirir. */
export type SurfaceChoice = "default" | "oled";

export function isSurfaceChoice(value: unknown): value is SurfaceChoice {
  return value === "default" || value === "oled";
}

/**
 * İlk boyama betiği: kayıtlı vurgu rengi ve yüzey seçimini `<html>`e yazar.
 * Tema geçişini next-themes kendi betiğiyle yapar; bu betik onun tamamlayıcısıdır.
 */
export const themeExtrasScript = `(function(){try{var r=document.documentElement;var a=localStorage.getItem("${ACCENT_STORAGE_KEY}");if(a){r.setAttribute("data-accent",a)}var s=localStorage.getItem("${SURFACE_STORAGE_KEY}");if(s==="oled"){r.setAttribute("data-surface","oled")}}catch(e){}})();`;
