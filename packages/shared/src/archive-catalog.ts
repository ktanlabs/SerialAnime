import { buildAnimeSlug } from "./catalog";

/**
 * Arşiv veritabanından (SerialAnimeArsiv.db) katalog içe aktarma kuralları (saf, testli).
 *
 * YALNIZCA katalog künyesi taşınır: başlık, tür, bölüm sayısı, sezon, puan. Video bağlantıları BU modülün konusu
 * değildir. Kurallar:
 *  - AniList kimliği olmayan satır alınmaz (`anime.anilist_id` zorunlu + benzersiz).
 *  - Eşleşme güveni düşük ("offline-partial") satır alınmaz: yanlış künye, eksik künyeden kötüdür.
 *  - Aynı AniList kimliğine düşen satırlardan en güvenilir olan kalır.
 *  - 18+ kuralı sitenin kuralıyla aynıdır: açık içerik (hentai/erotica) varsayılan olarak alınmaz; sınırda
 *    etiketler (borderline porn/nudity) alınır ama `isAdult = true` olarak işaretlenir (yalnızca yükselir).
 *  - Görsel adresi taşınmaz: site yalnızca AniList görsellerini kabul eder (`safeAniListImageUrl`); kapak ve özet
 *    AniList senkronuyla (`hydrate`) gelir.
 */
export interface ArchiveRow {
  /** Arşivdeki `anime.id` (yalnızca kararlı sıralama için). */
  id: number;
  title: string;
  anilistId: number | null;
  malId: number | null;
  englishTitle: string | null;
  nativeTitle: string | null;
  format: string | null;
  episodes: number | null;
  durationMin: number | null;
  status: string | null;
  season: string | null;
  year: number | null;
  /** Arşivde 0–10 ölçeği. */
  score: number | null;
  tags: string[];
  confidence: string | null;
}

export interface ArchiveAnimeInsert {
  anilistId: number;
  malId: number | null;
  slug: string;
  displayTitle: string;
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
  isAdult: boolean;
  /**
   * Bilinmeyen değer 0 yazılır (NULL değil): ana sayfa rafları `ORDER BY popularity DESC` kullanır ve
   * PostgreSQL'de NULL'lar önce gelir. AniList senkronu bu değerleri gerçekleriyle ezer.
   */
  popularity: number;
  trending: number;
}

export type ArchiveSkipReason = "no_anilist_id" | "low_confidence" | "explicit_adult" | "duplicate" | "no_title";

export type ArchiveMapResult = { ok: true; value: ArchiveAnimeInsert } | { ok: false; reason: ArchiveSkipReason };

/** Arşiv etiketi (küçük harf) → AniList türü. Tanınmayan etiketler (1400+ çeşit, çoğu gürültü) atılır. */
const GENRE_BY_TAG: Record<string, string> = {
  action: "Action",
  adventure: "Adventure",
  comedy: "Comedy",
  drama: "Drama",
  ecchi: "Ecchi",
  fantasy: "Fantasy",
  horror: "Horror",
  "mahou shoujo": "Mahou Shoujo",
  "magical girl": "Mahou Shoujo",
  mecha: "Mecha",
  robots: "Mecha",
  music: "Music",
  mystery: "Mystery",
  psychological: "Psychological",
  romance: "Romance",
  "sci-fi": "Sci-Fi",
  "science fiction": "Sci-Fi",
  "slice of life": "Slice of Life",
  sports: "Sports",
  supernatural: "Supernatural",
};

const EXPLICIT_TAGS = new Set(["hentai", "erotica"]);
const BORDERLINE_TAGS = new Set(["borderline porn", "nudity"]);

const STATUS_MAP: Record<string, string> = {
  FINISHED: "FINISHED",
  ONGOING: "RELEASING",
  UPCOMING: "NOT_YET_RELEASED",
};
const VALID_FORMATS = new Set(["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"]);
const VALID_SEASONS = new Set(["WINTER", "SPRING", "SUMMER", "FALL"]);

/** Küçük sayı = daha güvenilir. `null` = hiç alınmaz. */
export function confidenceRank(confidence: string | null): number | null {
  switch (confidence) {
    case "offline-manual-fix":
      return 0;
    case "offline-exact":
      return 1;
    case "offline-exact-syn":
      return 2;
    default:
      return null;
  }
}

export function mapArchiveGenres(tags: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of tags) {
    const genre = GENRE_BY_TAG[raw.trim().toLowerCase()];
    if (genre) out.add(genre);
  }
  return [...out].sort();
}

export function classifyArchiveAdult(tags: readonly string[]): { explicit: boolean; flagged: boolean } {
  const lower = tags.map((tag) => tag.trim().toLowerCase());
  const explicit = lower.some((tag) => EXPLICIT_TAGS.has(tag));
  return { explicit, flagged: explicit || lower.some((tag) => BORDERLINE_TAGS.has(tag)) };
}

function positiveInt(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

export function mapArchiveRow(row: ArchiveRow, options: { includeExplicit?: boolean } = {}): ArchiveMapResult {
  const anilistId = positiveInt(row.anilistId);
  if (anilistId === null) return { ok: false, reason: "no_anilist_id" };
  if (confidenceRank(row.confidence) === null) return { ok: false, reason: "low_confidence" };

  const displayTitle = (row.englishTitle?.trim() || row.title?.trim() || "").slice(0, 300);
  if (displayTitle.length === 0) return { ok: false, reason: "no_title" };

  const adult = classifyArchiveAdult(row.tags);
  if (adult.explicit && !options.includeExplicit) return { ok: false, reason: "explicit_adult" };

  const score = typeof row.score === "number" && row.score > 0 && row.score <= 10 ? Math.round(row.score * 10) : null;

  return {
    ok: true,
    value: {
      anilistId,
      malId: positiveInt(row.malId),
      slug: buildAnimeSlug(displayTitle, anilistId),
      displayTitle,
      titleEnglish: row.englishTitle?.trim() || null,
      titleNative: row.nativeTitle?.trim() || null,
      format: row.format && VALID_FORMATS.has(row.format) ? row.format : null,
      status: row.status ? (STATUS_MAP[row.status] ?? null) : null,
      episodes: positiveInt(row.episodes),
      durationMin: positiveInt(row.durationMin),
      season: row.season && VALID_SEASONS.has(row.season) ? row.season : null,
      seasonYear: positiveInt(row.year),
      averageScore: score,
      genres: mapArchiveGenres(row.tags),
      isAdult: adult.flagged,
      popularity: 0,
      trending: 0,
    },
  };
}

export interface ArchivePlan {
  rows: ArchiveAnimeInsert[];
  skipped: Record<ArchiveSkipReason, number>;
}

/** Tüm arşiv satırlarını eler, eşler, tekilleştirir. Sıra kararlıdır (sayfalı içe aktarma buna dayanır). */
export function planArchiveImport(rows: readonly ArchiveRow[], options: { includeExplicit?: boolean } = {}): ArchivePlan {
  const skipped: Record<ArchiveSkipReason, number> = { no_anilist_id: 0, low_confidence: 0, explicit_adult: 0, duplicate: 0, no_title: 0 };
  const best = new Map<number, { rank: number; sourceId: number; value: ArchiveAnimeInsert }>();

  for (const row of rows) {
    const mapped = mapArchiveRow(row, options);
    if (!mapped.ok) {
      skipped[mapped.reason] += 1;
      continue;
    }
    const rank = confidenceRank(row.confidence) as number;
    const current = best.get(mapped.value.anilistId);
    if (!current) {
      best.set(mapped.value.anilistId, { rank, sourceId: row.id, value: mapped.value });
      continue;
    }
    skipped.duplicate += 1;
    if (rank < current.rank || (rank === current.rank && row.id < current.sourceId)) {
      best.set(mapped.value.anilistId, { rank, sourceId: row.id, value: mapped.value });
    }
  }

  const sorted = [...best.values()].sort((a, b) => a.value.anilistId - b.value.anilistId);
  return { rows: sorted.map((entry) => entry.value), skipped };
}
