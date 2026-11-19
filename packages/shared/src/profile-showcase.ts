/**
 * Profil vitrini (Modül 10): sabitlenmiş animeler, sabitlenmiş liste ve sosyal bağlantılar.
 *
 * Kurallar tek kaynakta: API girişi doğrular, arayüz de aynı sınırları gösterir. Sunucu
 * doğrulaması istemciye bırakılmaz; buradaki fonksiyonlar saf ve testlidir.
 */

/** Vitrinde en fazla kaç anime sabitlenebilir. */
export const SHOWCASE_ANIME_LIMIT = 3;

/** Vitrinde en fazla kaç rozet sabitlenebilir. */
export const BADGE_SHOWCASE_LIMIT = 3;

/** En fazla kaç sosyal bağlantı eklenebilir. */
export const SOCIAL_LINKS_LIMIT = 4;

/** Tek bir bağlantı adresi için üst sınır. */
export const SOCIAL_LINK_URL_MAX = 200;

export const SOCIAL_LINK_LABELS = [
  "website",
  "x",
  "instagram",
  "youtube",
  "tiktok",
  "anilist",
  "myanimelist",
] as const;

export type SocialLinkLabel = (typeof SOCIAL_LINK_LABELS)[number];

export const SOCIAL_LINK_LABEL_TEXT: Record<SocialLinkLabel, string> = {
  website: "Web sitesi",
  x: "X",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
  anilist: "AniList",
  myanimelist: "MyAnimeList",
};

export const SOCIAL_LINK_PLACEHOLDERS: Record<SocialLinkLabel, string> = {
  website: "https://ornek.com",
  x: "https://x.com/kullanici",
  instagram: "https://instagram.com/kullanici",
  youtube: "https://youtube.com/@kanal",
  tiktok: "https://tiktok.com/@kullanici",
  anilist: "https://anilist.co/user/kullanici",
  myanimelist: "https://myanimelist.net/profile/kullanici",
};

export interface ProfileSocialLink {
  label: SocialLinkLabel;
  url: string;
}

export function isSocialLinkLabel(value: unknown): value is SocialLinkLabel {
  return typeof value === "string" && (SOCIAL_LINK_LABELS as readonly string[]).includes(value);
}

/**
 * Bağlantıyı güvenli biçime getirir: yalnızca https, kimlik bilgisi içermeyen, alan adı olan
 * adresler kabul edilir. Geçersizse `null` döner — sessizce düzeltilmez.
 */
export function normalizeSocialLinkUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw || raw.length > SOCIAL_LINK_URL_MAX) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes(".")) return null;
  return url.toString();
}

/** Profil bağlantı listesini doğrular. Herhangi bir satır geçersizse tüm istek reddedilir. */
export function normalizeSocialLinks(input: unknown): ProfileSocialLink[] | null {
  if (!Array.isArray(input) || input.length > SOCIAL_LINKS_LIMIT) return null;

  const links: ProfileSocialLink[] = [];
  const seen = new Set<SocialLinkLabel>();
  for (const entry of input) {
    if (!entry || typeof entry !== "object") return null;
    const { label, url } = entry as { label?: unknown; url?: unknown };
    if (!isSocialLinkLabel(label) || typeof url !== "string") return null;
    if (seen.has(label)) return null;

    const normalized = normalizeSocialLinkUrl(url);
    if (!normalized) return null;

    seen.add(label);
    links.push({ label, url: normalized });
  }
  return links;
}

/** Vitrine sabitlenecek anime kimlikleri: tekrarsız, pozitif tamsayı, sınır kadar. */
export function normalizeShowcaseAnimeIds(input: unknown): number[] | null {
  if (!Array.isArray(input) || input.length > SHOWCASE_ANIME_LIMIT) return null;

  const ids: number[] = [];
  for (const value of input) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) return null;
    if (ids.includes(value)) return null;
    ids.push(value);
  }
  return ids;
}

/** Vitrine sabitlenecek rozet kimlikleri: tekrarsız, boş olmayan, sınır kadar. */
export function normalizeShowcaseBadgeIds(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length > BADGE_SHOWCASE_LIMIT) return null;

  const ids: string[] = [];
  for (const value of input) {
    if (typeof value !== "string") return null;
    const id = value.trim();
    if (!id || id.length > 64) return null;
    if (ids.includes(id)) return null;
    ids.push(id);
  }
  return ids;
}

/** Kayıtlı bağlantıları güvenli biçime çevirir; bozuk/eski satırlar sessizce atılır. */
export function storedSocialLinks(value: unknown): ProfileSocialLink[] {
  if (!Array.isArray(value)) return [];
  const links: ProfileSocialLink[] = [];
  const seen = new Set<SocialLinkLabel>();
  for (const entry of value) {
    if (links.length >= SOCIAL_LINKS_LIMIT) break;
    if (!entry || typeof entry !== "object") continue;
    const { label, url } = entry as { label?: unknown; url?: unknown };
    if (!isSocialLinkLabel(label) || typeof url !== "string" || seen.has(label)) continue;
    const normalized = normalizeSocialLinkUrl(url);
    if (!normalized) continue;
    seen.add(label);
    links.push({ label, url: normalized });
  }
  return links;
}
