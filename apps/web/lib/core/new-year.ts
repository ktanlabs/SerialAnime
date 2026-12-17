import { isNewYearSeason } from "@serialanime/shared";

/** Yılbaşı teması tercihi: otomatik (mevsim penceresi), açık veya kapalı. */
export type NewYearPref = "auto" | "on" | "off";

export const NEW_YEAR_STORAGE_KEY = "serialanime-new-year";
export const NEW_YEAR_EVENT = "serialanime-new-year-change";
export const NEW_YEAR_CHOICES: readonly NewYearPref[] = ["auto", "on", "off"];
export const NEW_YEAR_LABELS: Record<NewYearPref, string> = {
  auto: "Otomatik",
  on: "Açık",
  off: "Kapalı",
};

export function isNewYearPref(value: unknown): value is NewYearPref {
  return typeof value === "string" && (NEW_YEAR_CHOICES as readonly string[]).includes(value);
}

export function readNewYearPref(): NewYearPref {
  if (typeof window === "undefined") return "auto";
  try {
    const value = window.localStorage.getItem(NEW_YEAR_STORAGE_KEY);
    return isNewYearPref(value) ? value : "auto";
  } catch {
    return "auto";
  }
}

export function writeNewYearPref(value: NewYearPref) {
  try {
    window.localStorage.setItem(NEW_YEAR_STORAGE_KEY, value);
  } catch {
    /* depolama kapalıysa yalnızca bu oturum için geçerli olur */
  }
  window.dispatchEvent(new Event(NEW_YEAR_EVENT));
}

/** Tercih ve tarih verildiğinde tema etkin mi? */
export function isNewYearEnabled(pref: NewYearPref, now: Date = new Date()): boolean {
  if (pref === "on") return true;
  if (pref === "off") return false;
  return isNewYearSeason(now);
}
