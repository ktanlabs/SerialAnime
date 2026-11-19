/**
 * SerialUpscale kalite profilleri (Modül 13).
 *
 * Profil, motorun iki ayarını belirler: keskinleştirme şiddeti ve zamansal harman ağırlığı.
 * Sözleşme burada tutuluyor çünkü hem web oynatıcısı hem (ileride) native köprü aynı değerleri
 * okumalı. Değerler 0–1 arasındadır; motor bunları shader uniform'larına doğrudan yazar.
 */

export const UPSCALE_PROFILES = ["off", "anime", "balanced", "cinema"] as const;

export type UpscaleProfile = (typeof UPSCALE_PROFILES)[number];

export interface UpscaleSettings {
  /** Motor açık mı? `off` profili motoru tamamen kapatır. */
  enabled: boolean;
  /** Unsharp mask şiddeti (0–1). */
  sharp: number;
  /** Zamansal harman ağırlığı (0–1); 0 ise akıcılaştırma yapılmaz. */
  blend: number;
}

/**
 * Profil tablosu. Animede kenarlar önemlidir (yüksek keskinlik, az harman); sinemada hareket
 * önceliklidir (düşük keskinlik, çok harman). Denge ortada durur.
 */
export const UPSCALE_PROFILE_SETTINGS: Record<UpscaleProfile, UpscaleSettings> = {
  off: { enabled: false, sharp: 0, blend: 0 },
  anime: { enabled: true, sharp: 0.65, blend: 0.2 },
  balanced: { enabled: true, sharp: 0.55, blend: 0.35 },
  cinema: { enabled: true, sharp: 0.4, blend: 0.5 },
};

export const UPSCALE_PROFILE_LABELS: Record<UpscaleProfile, string> = {
  off: "Kapalı",
  anime: "Anime",
  balanced: "Dengeli",
  cinema: "Sinema",
};

export const UPSCALE_PROFILE_HINTS: Record<UpscaleProfile, string> = {
  off: "Motor kapalı; video olduğu gibi oynar.",
  anime: "Çizgi kenarları belirginleşir, harman en az.",
  balanced: "Keskinlik ve akıcılık dengede.",
  cinema: "Daha yumuşak görüntü, en fazla harman.",
};

export function isUpscaleProfile(value: unknown): value is UpscaleProfile {
  return typeof value === "string" && (UPSCALE_PROFILES as readonly string[]).includes(value);
}
