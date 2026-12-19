import type { AgeBracket } from "./auth";
import { buildIdSlug, localDayKey, normalizeSearchQuery, slugify } from "./core";

export const ADULT_GENRE = "Hentai";

export const GENRE_LABELS: Record<string, string> = {
  Action: "Aksiyon",
  Adventure: "Macera",
  Comedy: "Komedi",
  Drama: "Dram",
  Ecchi: "Ecchi",
  Fantasy: "Fantezi",
  Hentai: "Yetişkin (18+)",
  Horror: "Korku",
  "Mahou Shoujo": "Büyülü Kız",
  Mecha: "Mecha",
  Music: "Müzik",
  Mystery: "Gizem",
  Psychological: "Psikolojik",
  Romance: "Romantizm",
  "Sci-Fi": "Bilim Kurgu",
  "Slice of Life": "Günlük Yaşam",
  Sports: "Spor",
  Supernatural: "Doğaüstü",
  Thriller: "Gerilim",
};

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
  RELEASING: "Yayınlanıyor",
  FINISHED: "Tamamlandı",
  NOT_YET_RELEASED: "Yakında",
  CANCELLED: "İptal",
  HIATUS: "Ara Verdi",
};

export type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export const SEASON_LABELS: Record<AnimeSeason, string> = {
  WINTER: "Kış",
  SPRING: "İlkbahar",
  SUMMER: "Yaz",
  FALL: "Sonbahar",
};

export interface SeasonRef {
  season: AnimeSeason;
  year: number;
}

export function currentSeason(date: Date = new Date()): SeasonRef {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  if (month <= 3) return { season: "WINTER", year };
  if (month <= 6) return { season: "SPRING", year };
  if (month <= 9) return { season: "SUMMER", year };
  return { season: "FALL", year };
}

export function nextSeason(refOrDate: SeasonRef | Date): SeasonRef {
  const ref = refOrDate instanceof Date ? currentSeason(refOrDate) : refOrDate;
  switch (ref.season) {
    case "WINTER": return { season: "SPRING", year: ref.year };
    case "SPRING": return { season: "SUMMER", year: ref.year };
    case "SUMMER": return { season: "FALL", year: ref.year };
    case "FALL": return { season: "WINTER", year: ref.year + 1 };
  }
}

export const BROWSE_PAGE_SIZE = 24;
export const BROWSE_SORTS = ["trending", "popular", "score", "newest", "title"] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];

export const BROWSE_SORT_LABELS: Record<BrowseSort, string> = {
  trending: "Gündemde",
  popular: "Popüler",
  score: "En Yüksek Puan",
  newest: "En Yeni",
  title: "İsme Göre",
};

export interface BrowseFilters {
  q: string;
  genre: string | null;
  format: string | null;
  status: string | null;
  season: AnimeSeason | null;
  year: number | null;
  sort: BrowseSort;
  page: number;
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function parseBrowseFilters(
  params: Record<string, string | string[] | undefined>,
  currentYear: number = new Date().getUTCFullYear(),
): BrowseFilters {
  const q = normalizeSearchQuery(firstParam(params.q));
  const genreRaw = firstParam(params.genre ?? params.tur).trim();
  const formatRaw = firstParam(params.format).trim().toUpperCase();
  const statusRaw = firstParam(params.status ?? params.durum).trim().toUpperCase();
  const seasonRaw = firstParam(params.season ?? params.sezon).trim().toUpperCase();
  const yearNum = Number.parseInt(firstParam(params.year ?? params.yil), 10);
  const sortRaw = firstParam(params.sort ?? params.sirala).trim().toLowerCase();
  const pageNum = Number.parseInt(firstParam(params.page ?? params.sayfa), 10);

  return {
    q,
    genre: genreRaw || null,
    format: formatRaw && formatRaw in FORMAT_LABELS ? formatRaw : null,
    status: statusRaw && statusRaw in STATUS_LABELS ? statusRaw : null,
    season: seasonRaw === "WINTER" || seasonRaw === "SPRING" || seasonRaw === "SUMMER" || seasonRaw === "FALL" ? seasonRaw : null,
    year: Number.isFinite(yearNum) && yearNum >= 1950 && yearNum <= currentYear + 2 ? yearNum : null,
    sort: (BROWSE_SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as BrowseSort) : "popular",
    page: Number.isFinite(pageNum) && pageNum >= 1 ? Math.min(pageNum, 500) : 1,
  };
}

export function hasBrowseFilter(filters: BrowseFilters): boolean {
  return Boolean(filters.q || filters.genre || filters.format || filters.status || filters.season || filters.year);
}

export const hasBrowseFilters = hasBrowseFilter;

export function browseQueryString(filters: Omit<BrowseFilters, "q"> & { q: string | null }, pageOverride?: number): string {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.genre) sp.set("genre", filters.genre);
  if (filters.format) sp.set("format", filters.format);
  if (filters.status) sp.set("status", filters.status);
  if (filters.season) sp.set("season", filters.season);
  if (filters.year) sp.set("year", String(filters.year));
  if (filters.sort && filters.sort !== "popular") sp.set("sort", filters.sort);
  const page = pageOverride ?? filters.page;
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export interface ContentViewer {
  ageBracket?: AgeBracket | null;
  isAdult?: boolean;
  adultContentEnabled?: boolean;
  safeMode?: boolean;
}

export interface ContentFilter {
  includeAdult: boolean;
  excludeEcchi: boolean;
  allowAdult: boolean;
}

export function contentFilterFor(viewer: ContentViewer | null | undefined): ContentFilter {
  const isAdult = viewer?.ageBracket ? viewer.ageBracket === "adult" : Boolean(viewer?.isAdult);
  const allowAdult = Boolean(isAdult && viewer?.adultContentEnabled && !viewer?.safeMode);
  const excludeEcchi = !isAdult || Boolean(viewer?.safeMode);
  return { includeAdult: allowAdult, excludeEcchi, allowAdult };
}

export function canViewItem(
  viewer: ContentViewer | null | undefined,
  item: { isAdult?: boolean | null; genres?: readonly string[] | null },
): boolean {
  const adult = Boolean(item.isAdult || item.genres?.includes(ADULT_GENRE));
  if (!adult) return true;
  return contentFilterFor(viewer).includeAdult;
}

export interface AnimeStudio {
  id?: number;
  name: string;
  isMain?: boolean;
}

export interface AniListMedia {
  id: number;
  idMal?: number | null;
  title: { romaji?: string | null; english?: string | null; native?: string | null };
  description?: string | null;
  coverImage?: { extraLarge?: string | null; large?: string | null; color?: string | null };
  bannerImage?: string | null;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null };
  endDate?: { year?: number | null; month?: number | null; day?: number | null };
  averageScore?: number | null;
  popularity?: number | null;
  trending?: number | null;
  genres?: string[] | null;
  studios?: { nodes?: Array<{ id?: number; name: string; isAnimationStudio?: boolean }> } | null;
  isAdult?: boolean | null;
  trailer?: { site?: string | null; id?: string | null } | null;
  nextAiringEpisode?: { episode?: number | null; airingAt?: number | null } | null;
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

function formatFuzzyDate(d?: { year?: number | null; month?: number | null; day?: number | null }): string | null {
  if (!d?.year) return null;
  const m = String(d.month ?? 1).padStart(2, "0");
  const day = String(d.day ?? 1).padStart(2, "0");
  return `${d.year}-${m}-${day}`;
}

export function mapAniListMedia(media: AniListMedia): AnimeUpsert {
  const displayTitle = media.title?.english || media.title?.romaji || media.title?.native || `Anime ${media.id}`;
  const studios: AnimeStudio[] = (media.studios?.nodes ?? [])
    .filter((s) => s?.name)
    .map((s) => ({ id: s.id, name: s.name, isMain: Boolean(s.isAnimationStudio) }));
  return {
    anilistId: media.id,
    malId: media.idMal ?? null,
    slug: buildIdSlug(displayTitle, media.id),
    displayTitle,
    titleRomaji: media.title?.romaji ?? null,
    titleEnglish: media.title?.english ?? null,
    titleNative: media.title?.native ?? null,
    synopsis: media.description ? media.description.replace(/<[^>]+>/g, "").trim() : null,
    coverUrl: media.coverImage?.extraLarge ?? media.coverImage?.large ?? null,
    coverColor: media.coverImage?.color ?? null,
    bannerUrl: media.bannerImage ?? null,
    format: media.format ?? null,
    status: media.status ?? null,
    episodes: media.episodes ?? null,
    durationMin: media.duration ?? null,
    season: media.season ?? null,
    seasonYear: media.seasonYear ?? null,
    startDate: formatFuzzyDate(media.startDate),
    endDate: formatFuzzyDate(media.endDate),
    averageScore: media.averageScore ?? null,
    popularity: media.popularity ?? null,
    trending: media.trending ?? null,
    genres: Array.isArray(media.genres) ? media.genres.filter(Boolean) : [],
    studios,
    isAdult: Boolean(media.isAdult || media.genres?.includes(ADULT_GENRE)),
    trailerSite: media.trailer?.site ?? null,
    trailerId: media.trailer?.id ?? null,
    nextEpisode: media.nextAiringEpisode?.episode ?? null,
    nextAiringAt: media.nextAiringEpisode?.airingAt ? new Date(media.nextAiringEpisode.airingAt * 1000) : null,
  };
}

export interface MalRating {
  code: string | null;
  adult: boolean;
  isAdult: boolean;
}

export function parseMalRating(raw: string | null | undefined): MalRating {
  if (!raw) return { code: null, adult: false, isAdult: false };
  const code = raw.trim().toLowerCase();
  const isAdult = code === "r+" || code === "rx" || code.includes("hentai");
  return { code: code || null, adult: isAdult, isAdult };
}

export interface MalListEntry {
  node: { id: number; title?: string; num_episodes?: number };
  list_status?: {
    status?: string;
    score?: number;
    num_episodes_watched?: number;
    start_date?: string;
    finish_date?: string;
  };
}

export interface MalImportRow {
  malId: number;
  status: "watching" | "completed" | "planned" | "on_hold" | "dropped";
  episodesWatched: number;
  rating: number | null;
  ratingHalfSteps: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
}

export function mapMalEntry(entry: MalListEntry): MalImportRow | null {
  const malId = entry?.node?.id;
  if (!Number.isSafeInteger(malId) || malId <= 0) return null;
  const rawStatus = entry.list_status?.status ?? "plan_to_watch";
  const statusMap: Record<string, MalImportRow["status"]> = {
    watching: "watching",
    completed: "completed",
    on_hold: "on_hold",
    dropped: "dropped",
    plan_to_watch: "planned",
    planned: "planned",
  };
  const status = statusMap[rawStatus] ?? "planned";
  const score = entry.list_status?.score ?? 0;
  const ratingHalfSteps = score > 0 ? Math.min(10, Math.max(1, Math.round(score))) : null;
  const parseDate = (s?: string) => {
    if (!s) return null;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  return {
    malId,
    status,
    episodesWatched: Math.max(0, Math.floor(entry.list_status?.num_episodes_watched ?? 0)),
    rating: ratingHalfSteps,
    ratingHalfSteps,
    startedAt: parseDate(entry.list_status?.start_date),
    completedAt: parseDate(entry.list_status?.finish_date),
  };
}

export interface ArchiveRow {
  id?: number;
  title?: string;
  anilistId?: number | null;
  malId?: number | null;
  englishTitle?: string | null;
  nativeTitle?: string | null;
  format?: string | null;
  episodes?: number | null;
  durationMin?: number | null;
  status?: string | null;
  season?: string | null;
  year?: number | null;
  score?: number | null;
  tags?: string[] | null;
}

export type ArchiveSkipReason = "no_anilist_id" | "no_title" | "duplicate" | "explicit";

export interface ArchiveAnimeInsert {
  anilistId: number;
  malId: number | null;
  slug: string;
  displayTitle: string;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  durationMin: number | null;
  season: string | null;
  seasonYear: number | null;
  averageScore: number | null;
  genres: string[];
  studios: AnimeStudio[];
  isAdult: boolean;
}

export interface ArchivePlan {
  rows: ArchiveAnimeInsert[];
  skipped: Record<ArchiveSkipReason, number>;
}

export function planArchiveImport(input: ArchiveRow[], options: { includeExplicit?: boolean } = {}): ArchivePlan {
  const skipped: Record<ArchiveSkipReason, number> = {
    no_anilist_id: 0,
    no_title: 0,
    duplicate: 0,
    explicit: 0,
  };
  const seen = new Set<number>();
  const rows: ArchiveAnimeInsert[] = [];
  for (const item of input) {
    const anilistId = item.anilistId;
    if (!anilistId || !Number.isSafeInteger(anilistId)) {
      skipped.no_anilist_id += 1;
      continue;
    }
    const title = item.title?.trim();
    if (!title) {
      skipped.no_title += 1;
      continue;
    }
    if (seen.has(anilistId)) {
      skipped.duplicate += 1;
      continue;
    }
    const tags = Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
    const isAdult = tags.includes("hentai") || tags.includes("explicit");
    if (isAdult && !options.includeExplicit) {
      skipped.explicit += 1;
      continue;
    }
    seen.add(anilistId);
    rows.push({
      anilistId,
      malId: item.malId ?? null,
      slug: `${slugify(title)}-${anilistId}`,
      displayTitle: title,
      titleRomaji: title,
      titleEnglish: item.englishTitle ?? null,
      titleNative: item.nativeTitle ?? null,
      format: item.format ?? null,
      status: item.status ?? null,
      episodes: item.episodes ?? null,
      durationMin: item.durationMin ?? null,
      season: item.season ?? null,
      seasonYear: item.year ?? null,
      averageScore: typeof item.score === "number" ? Math.round(item.score * 10) : null,
      genres: [],
      studios: [],
      isAdult,
    });
  }
  return { rows, skipped };
}

export interface AiringEntry {
  id?: number;
  animeId: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  episode: number;
  airingAt: string;
}

export function groupAiringByLocalDay<T extends { airingAt: string | Date }>(
  entries: T[],
  timeZone = "Europe/Istanbul",
): Array<{ day: string; dayKey: string; entries: T[] }> {
  const map = new Map<string, T[]>();
  for (const entry of entries) {
    const day = localDayKey(entry.airingAt, timeZone);
    const list = map.get(day) ?? [];
    list.push(entry);
    map.set(day, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({ day, dayKey: day, entries: list }));
}

export function listEpisodeNumbers(total: number | null | undefined, released?: number | null): number[] {
  const max = Math.max(0, Math.min(total ?? released ?? 0, 2000));
  return Array.from({ length: max }, (_, i) => i + 1);
}

export function halfStepsToStars(halfSteps: number): number {
  return Math.max(0, Math.min(5, halfSteps / 2));
}

export function averageStars(sumOrRatings: number | number[], count?: number): number | null {
  if (Array.isArray(sumOrRatings)) {
    if (sumOrRatings.length === 0) return null;
    const sum = sumOrRatings.reduce((acc, r) => acc + r, 0);
    return Math.round((sum / sumOrRatings.length) * 10) / 10;
  }
  if (!count || count <= 0) return null;
  return Math.round((sumOrRatings / count) * 10) / 10;
}

export function formatStars(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(1).replace(".", ",");
}

export function nextRatingOnTap(current: number | null, tappedStar: number): number | null {
  if (current === tappedStar) return null;
  return tappedStar;
}
