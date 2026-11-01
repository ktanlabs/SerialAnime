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

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  if (choice !== "system") return choice;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function readStoredTheme(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

const listeners = new Set<() => void>();

/** `useSyncExternalStore` için: tema tercihi değişince (bu sekmede ya da başka sekmede) haber verir. */
export function subscribeToTheme(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.setAttribute("data-theme", resolveTheme(choice));
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    /* depolama kapalı olabilir; tema yine de bu oturumda uygulanır */
  }
  listeners.forEach((listener) => listener());
}

/**
 * <head> içinde, ilk boyamadan ÖNCE çalışır (yanıp sönmeyi önler).
 * Kasıtlı olarak bağımlılıksız ve küçük tutulur.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var c=localStorage.getItem(k);if(c!=="light"&&c!=="dark"&&c!=="amoled")c="system";var r=c;if(c==="system"){r=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",r)}catch(e){document.documentElement.setAttribute("data-theme","light")}})();`;
