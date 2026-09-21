import { safeAniListImageUrl, cleanDescription, slugify } from "./text";

/* ---------- Etiketler (AniList sabitleri → Türkçe) ---------- */

export const FORMAT_LABELS: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "Kısa TV",
  MOVIE: "Film",
  SPECIAL: "Özel",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Müzik",
};

export const STATUS_LABELS: Record<string, string> = {
  FINISHED: "Tamamlandı",
  RELEASING: "Yayında",
  NOT_YET_RELEASED: "Yakında",
  CANCELLED: "İptal edildi",
  HIATUS: "Ara verdi",
};

export const SEASON_LABELS: Record<string, string> = {
  WINTER: "Kış",
  SPRING: "İlkbahar",
  SUMMER: "Yaz",
  FALL: "Sonbahar",
};

export function labelOf(map: Record<string, string>, key: string | null | undefined): string | null {
  return key ? (map[key] ?? null) : null;
}

/* ---------- Sezonlar ---------- */

export type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export function currentSeason(now: Date = new Date()): { season: AnimeSeason; year: number } {
  const month = now.getUTCMonth(); // 0–11
  const season: AnimeSeason = month < 3 ? "WINTER" : month < 6 ? "SPRING" : month < 9 ? "SUMMER" : "FALL";
  return { season, year: now.getUTCFullYear() };
}

export function nextSeason(now: Date = new Date()): { season: AnimeSeason; year: number } {
  const { season, year } = currentSeason(now);
  const order: AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];
  const index = order.indexOf(season);
  const next = order[(index + 1) % 4] as AnimeSeason;
  return { season: next, year: season === "FALL" ? year + 1 : year };
}

/* ---------- MAL (Jikan) yaş derecesi ---------- */

export type MalRatingCode = "G" | "PG" | "PG-13" | "R" | "R+" | "Rx";

export interface MalRating {
  code: MalRatingCode;
  label: string;
  /** Ürün kararı: R+ (hafif çıplaklık) ve Rx 18+ sayılır; 18 yaş altına kapalıdır. */
  adult: boolean;
}

const RATING_LABELS: Record<MalRatingCode, string> = {
  G: "Her yaş",
  PG: "Çocuklar için",
  "PG-13": "13+",
  R: "17+",
  "R+": "18+ (hafif çıplaklık)",
  Rx: "18+ (yetişkin)",
};

/** Jikan `rating` alanını ("PG-13 - Teens 13 or older" gibi) yapılandırılmış hale getirir. */
export function parseMalRating(raw: string | null | undefined): MalRating | null {
  if (!raw) return null;
  const value = raw.trim();

  let code: MalRatingCode | null = null;
  if (value.startsWith("Rx")) code = "Rx";
  else if (value.startsWith("R+")) code = "R+";
  else if (value.startsWith("R -") || value.startsWith("R-")) code = "R";
  else if (value.startsWith("PG-13")) code = "PG-13";
  else if (value.startsWith("PG")) code = "PG";
  else if (value.startsWith("G")) code = "G";

  if (!code) return null;
  return { code, label: RATING_LABELS[code], adult: code === "R+" || code === "Rx" };
}

export function ageLabel(input: { isAdult: boolean; malRatingCode?: string | null }): string | null {
  const code = input.malRatingCode as MalRatingCode | null | undefined;
  if (code && code in RATING_LABELS) return RATING_LABELS[code];
  return input.isAdult ? "18+" : null;
}

/* ---------- AniList → veritabanı eşlemesi ---------- */

export interface AniListFuzzyDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

export interface AniListMedia {
  id: number;
  idMal: number | null;
  title: { romaji: string | null; english: string | null; native: string | null };
  format: string | null;
  status: string | null;
  episodes: number | null;
  duration: number | null;
  season: string | null;
  seasonYear: number | null;
  startDate: AniListFuzzyDate | null;
  endDate: AniListFuzzyDate | null;
  genres: string[] | null;
  averageScore: number | null;
  popularity: number | null;
  trending: number | null;
  isAdult: boolean | null;
  description: string | null;
  coverImage: { extraLarge: string | null; large: string | null; color: string | null } | null;
  bannerImage: string | null;
  trailer: { id: string | null; site: string | null } | null;
  studios: { edges: Array<{ isMain: boolean; node: { id: number; name: string; isAnimationStudio: boolean } }> } | null;
  nextAiringEpisode: { airingAt: number; episode: number } | null;
}

export interface AnimeStudio {
  id: number;
  name: string;
  isMain: boolean;
}

export interface AnimeUpsert {
  anilistId: number;
  malId: number | null;
  slug: string;
  displayTitle: string;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  coverColor: string | null;
  bannerUrl: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  durationMin: number | null;
  season: string | null;
  seasonYear: number | null;
  startDate: string | null;
  endDate: string | null;
  averageScore: number | null;
  popularity: number | null;
  trending: number | null;
  genres: string[];
  studios: AnimeStudio[];
  isAdult: boolean;
  trailerSite: string | null;
  trailerId: string | null;
  nextEpisode: number | null;
  nextAiringAt: Date | null;
}

export function fuzzyDateToIso(date: AniListFuzzyDate | null | undefined): string | null {
  if (!date || !date.year || !date.month || !date.day) return null;
  const mm = String(date.month).padStart(2, "0");
  const dd = String(date.day).padStart(2, "0");
  return `${date.year}-${mm}-${dd}`;
}

export function pickDisplayTitle(title: AniListMedia["title"], id: number): string {
  return title.english?.trim() || title.romaji?.trim() || title.native?.trim() || `Anime ${id}`;
}

/** `naruto-shippuden-1735` → 1735. Adresteki son sayı AniList kimliğidir. */
export function parseAnimeSlugId(slug: string): number | null {
  const match = /-(\d{1,9})$/.exec(slug);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function buildAnimeSlug(displayTitle: string, anilistId: number): string {
  return `${slugify(displayTitle)}-${anilistId}`;
}

export function mapAniListMedia(media: AniListMedia): AnimeUpsert {
  const displayTitle = pickDisplayTitle(media.title, media.id);
  const studios: AnimeStudio[] = (media.studios?.edges ?? [])
    .filter((edge) => edge.node.isAnimationStudio)
    .map((edge) => ({ id: edge.node.id, name: edge.node.name, isMain: edge.isMain }))
    .sort((a, b) => Number(b.isMain) - Number(a.isMain));

  return {
    anilistId: media.id,
    malId: media.idMal ?? null,
    slug: buildAnimeSlug(displayTitle, media.id),
    displayTitle,
    titleRomaji: media.title.romaji ?? null,
    titleEnglish: media.title.english ?? null,
    titleNative: media.title.native ?? null,
    synopsis: cleanDescription(media.description),
    coverUrl: safeAniListImageUrl(media.coverImage?.extraLarge ?? media.coverImage?.large),
    coverColor: /^#[0-9a-fA-F]{6}$/.test(media.coverImage?.color ?? "") ? (media.coverImage?.color as string) : null,
    bannerUrl: safeAniListImageUrl(media.bannerImage),
    format: media.format ?? null,
    status: media.status ?? null,
    episodes: media.episodes ?? null,
    durationMin: media.duration ?? null,
    season: media.season ?? null,
    seasonYear: media.seasonYear ?? null,
    startDate: fuzzyDateToIso(media.startDate),
    endDate: fuzzyDateToIso(media.endDate),
    averageScore: media.averageScore ?? null,
    popularity: media.popularity ?? null,
    trending: media.trending ?? null,
    genres: media.genres ?? [],
    studios,
    isAdult: Boolean(media.isAdult),
    trailerSite: media.trailer?.site?.toLowerCase() ?? null,
    trailerId: media.trailer?.id ?? null,
    nextEpisode: media.nextAiringEpisode?.episode ?? null,
    nextAiringAt: media.nextAiringEpisode ? new Date(media.nextAiringEpisode.airingAt * 1000) : null,
  };
}
