import { isUpscaleProfile, type UpscaleProfile } from "@serialanime/shared";

/**
 * Oynatıcı tercihleri (cihazda saklanır).
 *
 * Tercihler küçük bir dış depoda tutulur: localStorage'dan okuma efekt içinde setState çağrısı
 * gerektirmeden `useSyncExternalStore` ile yapılır. Oynatıcı bileşeninden ayrı durur ki
 * saklama/doğrulama kuralları tek yerde kalsın.
 */

export interface PlayerPrefs {
  /** İleri/geri sarma adımı (saniye). */
  seekStep: number;
  rate: number;
  autoSkipIntro: boolean;
  /** SerialUpscale profili: kapalı / anime / dengeli / sinema. */
  upscale: UpscaleProfile;
}

const PREFS_KEY = "serialanime.player.prefs";
export const SEEK_STEPS = [3, 5, 10, 15, 30];
export const RATES = [0.75, 1, 1.25, 1.5, 2];
export const DEFAULT_PREFS: PlayerPrefs = { seekStep: 5, rate: 1, autoSkipIntro: false, upscale: "off" };

export function readPrefs(): PlayerPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
    return {
      seekStep: SEEK_STEPS.includes(Number(parsed.seekStep))
        ? Number(parsed.seekStep)
        : DEFAULT_PREFS.seekStep,
      rate: RATES.includes(Number(parsed.rate)) ? Number(parsed.rate) : DEFAULT_PREFS.rate,
      autoSkipIntro: parsed.autoSkipIntro === true,
      upscale: isUpscaleProfile(parsed.upscale) ? parsed.upscale : DEFAULT_PREFS.upscale,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

let prefsCache: PlayerPrefs | null = null;
const prefListeners = new Set<() => void>();

export function prefsSnapshot(): PlayerPrefs {
  if (!prefsCache) prefsCache = readPrefs();
  return prefsCache;
}

export function subscribePrefs(listener: () => void): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

export function writePrefs(patch: Partial<PlayerPrefs>): void {
  prefsCache = { ...prefsSnapshot(), ...patch };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefsCache));
  } catch {
    /* depolama kapalıysa oturumluk kalır */
  }
  for (const listener of prefListeners) listener();
}
