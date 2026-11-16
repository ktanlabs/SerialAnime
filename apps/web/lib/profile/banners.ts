/**
 * Varsayılan bannerlar: yalnızca renk degradesi. Şekil, desen veya animasyon yok —
 * tema ne olursa olsun metin okunur kalır. Seçim `equipped_items` tablosunda
 * `banner_preset` türüyle `preset:<key>` olarak saklanır.
 */

export interface ProfileBanner {
  key: string;
  name: string;
  className: string;
}

export const BANNER_EQUIP_KIND = "banner_preset";

export const PROFILE_BANNERS: readonly ProfileBanner[] = [
  { key: "sakura", name: "Sakura", className: "banner-preset-sakura" },
  { key: "ink", name: "Mürekkep", className: "banner-preset-ink" },
  { key: "dawn", name: "Şafak", className: "banner-preset-dawn" },
  { key: "tide", name: "Gelgit", className: "banner-preset-tide" },
  { key: "night", name: "Gece", className: "banner-preset-night" },
  { key: "paper", name: "Kâğıt", className: "banner-preset-paper" },
  { key: "moss", name: "Yosun", className: "banner-preset-moss" },
] as const;

export const DEFAULT_BANNER = PROFILE_BANNERS[0]!;

export function bannerByKey(key: string | null | undefined): ProfileBanner | null {
  if (!key) return null;
  return PROFILE_BANNERS.find((banner) => banner.key === key) ?? null;
}

/** `preset:sakura` ya da boş değeri güvenli bir banner seçimine çevirir. */
export function bannerFromEquipped(value: string | null | undefined): ProfileBanner {
  const key = value?.startsWith("preset:") ? value.slice("preset:".length) : value;
  return bannerByKey(key) ?? DEFAULT_BANNER;
}

export function bannerValue(key: string): string {
  return `preset:${key}`;
}
