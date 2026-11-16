import { createPersistentStore, useStore } from "./store";
import type { Prefs } from "./types";

export const DEFAULT_PREFS: Prefs = {
  theme: "dark",
  accentHue: 258,
  fontScale: "normal",
  motion: "full",
  dataSaver: false,
  onboarded: false,
  searchHistory: [],
};

export const prefsStore = createPersistentStore<Prefs>("serialanime.prefs.v1", DEFAULT_PREFS);

export function usePrefs(): Prefs {
  return useStore(prefsStore);
}

export function updatePrefs(patch: Partial<Prefs>): void {
  prefsStore.set((current) => ({ ...current, ...patch }));
}

export function rememberSearch(term: string): void {
  const trimmed = term.trim();
  if (trimmed.length < 2) return;
  prefsStore.set((current) => {
    const history = [trimmed, ...current.searchHistory.filter((entry) => entry !== trimmed)].slice(0, 8);
    return { ...current, searchHistory: history };
  });
}

export function clearSearchHistory(): void {
  updatePrefs({ searchHistory: [] });
}

/** Tema tercihini belgeye uygular: `<html data-theme data-font data-motion style="--accent-h">`. */
export function applyPrefsToDocument(prefs: Prefs): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset["theme"] = prefs.theme;
  root.dataset["font"] = prefs.fontScale;
  root.dataset["motion"] = prefs.motion;
  root.style.setProperty("--accent-h", String(prefs.accentHue));
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = prefs.theme === "light" ? "#fbfbfd" : prefs.theme === "amoled" ? "#000000" : "#17181c";
  if (meta) meta.setAttribute("content", color);
}
