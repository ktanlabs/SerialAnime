import { isUpscaleProfile, type UpscaleProfile } from "@serialanime/shared";

/**
 * Oynatıcı tercihleri.
 *
 * Tercihler küçük bir dış depoda tutulur: localStorage'dan okuma efekt içinde setState çağrısı
 * gerektirmeden `useSyncExternalStore` ile yapılır. Oynatıcı bileşeninden ayrı durur ki
 * saklama/doğrulama kuralları tek yerde kalsın.
 *
 * İki tür tercih var:
 * - **Hesaba yazılanlar** (`autoSkipIntro`, `autoplayNextEpisode`): giriş yapılmışsa sunucudaki
 *   kullanıcı satırına da yazılır, sayfa açılışında hesaptaki değer cihazdakini geçersiz kılar.
 *   Böylece telefonda açtığın intro atlama masaüstünde de geçerli olur.
 * - **Cihazda kalanlar** (`rate`, `seekStep`, `upscale`): GPU ve ekran boyutu cihaza bağlı
 *   olduğundan hesaba yazılmaz.
 */

export interface PlayerPrefs {
  /** İleri/geri sarma adımı (saniye). */
  seekStep: number;
  rate: number;
  autoSkipIntro: boolean;
  /** Bölüm bitince sonraki bölüme kendiliğinden geç (hesaba yazılır). */
  autoplayNextEpisode: boolean;
  /** SerialUpscale profili: kapalı / anime / dengeli / sinema. */
  upscale: UpscaleProfile;
}

/** Hesaba yazılan alanlar. `writePrefs` yalnızca bunlar için sunucuya istek atar. */
export const ACCOUNT_PREF_KEYS = ["autoSkipIntro", "autoplayNextEpisode"] as const;
export type AccountPrefs = Pick<PlayerPrefs, (typeof ACCOUNT_PREF_KEYS)[number]>;

const PREFS_KEY = "serialanime.player.prefs";
export const SEEK_STEPS = [3, 5, 10, 15, 30];
export const RATES = [0.75, 1, 1.25, 1.5, 2];
export const DEFAULT_PREFS: PlayerPrefs = {
  seekStep: 5,
  rate: 1,
  autoSkipIntro: false,
  autoplayNextEpisode: true,
  upscale: "off",
};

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
      // Eski kayıtlarda alan yok: varsayılan açık kalır.
      autoplayNextEpisode: parsed.autoplayNextEpisode !== false,
      upscale: isUpscaleProfile(parsed.upscale) ? parsed.upscale : DEFAULT_PREFS.upscale,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

let prefsCache: PlayerPrefs | null = null;
const prefListeners = new Set<() => void>();

/**
 * Hesap senkronu yalnızca sunucudan geçerli tercihler geldikten sonra açılır: böylece
 * giriş yapmamış ziyaretçide her tercih değişiminde 401 üreten boş istek atılmaz.
 */
let accountSyncEnabled = false;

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

function persist(next: PlayerPrefs): void {
  prefsCache = next;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    /* depolama kapalıysa oturumluk kalır */
  }
  for (const listener of prefListeners) listener();
}

/** Hesaba yazılan alanları sunucuya iletir; hata sessizce yutulur (yerel değer geçerli kalır). */
function syncAccountPrefs(patch: Partial<PlayerPrefs>): void {
  if (!accountSyncEnabled) return;
  const body: Partial<Record<(typeof ACCOUNT_PREF_KEYS)[number], boolean>> = {};
  for (const key of ACCOUNT_PREF_KEYS) {
    const value = patch[key];
    if (typeof value === "boolean") body[key] = value;
  }
  if (Object.keys(body).length === 0) return;
  void fetch("/api/settings/player", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {
    /* çevrimdışı: tercih cihazda kaldı, sonraki değişimde tekrar denenir */
  });
}

export function writePrefs(patch: Partial<PlayerPrefs>): void {
  persist({ ...prefsSnapshot(), ...patch });
  syncAccountPrefs(patch);
}

/**
 * Sunucudaki hesap tercihlerini uygular ve senkronu açar. Cihaz tercihlerine (hız, sarma,
 * upscale) dokunmaz. Sayfa açılışında hesap değeri kazanır; aksi hâlde ikinci cihazda yapılan
 * değişiklik bu cihazda hiç görünmezdi.
 */
export function applyAccountPrefs(values: AccountPrefs): void {
  accountSyncEnabled = true;
  persist({
    ...prefsSnapshot(),
    autoSkipIntro: values.autoSkipIntro,
    autoplayNextEpisode: values.autoplayNextEpisode,
  });
}

/** Yalnızca testler/oturum kapatma için: senkronu kapatır. */
export function disableAccountPrefsSync(): void {
  accountSyncEnabled = false;
}
