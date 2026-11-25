import "server-only";

import { and, animeTitleSearchCondition, asc, db, desc, eq, gte, inArray, schema, sql } from "@serialanime/db";
import {
  EMPTY_LIBRARY_ENTRY,
  contentFilterFor,
  LIBRARY_STATUSES,
  averageStars,
  halfStepsToStars,
  isLibraryStatus,
  type ContentViewer,
  type LibraryEntryDto,
  type LibraryStatus,
} from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";

type LibraryRow = typeof schema.libraryEntry.$inferSelect;

export function libraryRowToDto(row: LibraryRow | undefined | null): LibraryEntryDto {
  if (!row) return EMPTY_LIBRARY_ENTRY;
  return {
    status: isLibraryStatus(row.status) ? row.status : null,
    episodesWatched: row.episodesWatched,
    rating: row.ratingHalfSteps === null ? null : halfStepsToStars(row.ratingHalfSteps),
    liked: row.liked,
    saved: row.saved,
  };
}

export async function getLibraryRow(userId: string, animeId: number): Promise<LibraryRow | null> {
  const [row] = await db
    .select()
    .from(schema.libraryEntry)
    .where(and(eq(schema.libraryEntry.userId, userId), eq(schema.libraryEntry.animeId, animeId)))
    .limit(1);
  return row ?? null;
}

export async function getLibraryEntry(userId: string, animeId: number): Promise<LibraryEntryDto> {
  return libraryRowToDto(await getLibraryRow(userId, animeId));
}

export interface CommunityStats {
  ratingAverage: number | null;
  ratingCount: number;
  likeCount: number;
  saveCount: number;
}

/** Topluluk puanı ve sayaçlar. (Yoğunlaşınca sayaç sütunlarına/önbelleğe taşınacak.) */
export async function getCommunityStats(animeId: number): Promise<CommunityStats> {
  const [row] = await db
    .select({
      ratingSum: sql<number>`coalesce(sum(${schema.libraryEntry.ratingHalfSteps}), 0)::int`,
      ratingCount: sql<number>`count(${schema.libraryEntry.ratingHalfSteps})::int`,
      likeCount: sql<number>`count(*) filter (where ${schema.libraryEntry.liked})::int`,
      saveCount: sql<number>`count(*) filter (where ${schema.libraryEntry.saved})::int`,
    })
    .from(schema.libraryEntry)
    .where(eq(schema.libraryEntry.animeId, animeId));

  const ratingCount = row?.ratingCount ?? 0;
  return {
    ratingAverage: averageStars(row?.ratingSum ?? 0, ratingCount),
    ratingCount,
    likeCount: row?.likeCount ?? 0,
    saveCount: row?.saveCount ?? 0,
  };
}

export const LIBRARY_FILTERS = ["all", ...LIBRARY_STATUSES, "liked", "saved"] as const;
export type LibraryFilter = (typeof LIBRARY_FILTERS)[number];

export function isLibraryFilter(value: unknown): value is LibraryFilter {
  return typeof value === "string" && (LIBRARY_FILTERS as readonly string[]).includes(value);
}

export const LIBRARY_SORTS = ["updated", "title", "rating", "score"] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

export const LIBRARY_SORT_LABELS: Record<LibrarySort, string> = {
  updated: "Son güncel",
  title: "Başlık",
  rating: "Puanım",
  score: "Site puanı",
};

export function isLibrarySort(value: unknown): value is LibrarySort {
  return typeof value === "string" && (LIBRARY_SORTS as readonly string[]).includes(value);
}

export interface LibraryListItem extends AnimeCardData {
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
  /** Yarım bırakılan bölümün konumu (0-100). Kartın ilerleme çubuğunu besler; yoksa null. */
  progress: number | null;
}

interface ListLibraryOptions {
  /** Başlıkta arama (Türkçe karakterden bağımsız, büyük/küçük harf duyarsız). */
  query?: string;
  sort?: LibrarySort;
}

/** Kullanıcının kütüphanesi. 18+ filtresi burada da uygulanır (yaş kısıtı sonradan değişse bile sızıntı olmaz). */
export async function listLibrary(
  userId: string,
  viewer: ContentViewer | null,
  filter: LibraryFilter,
  limit = 120,
  options: ListLibraryOptions = {},
): Promise<LibraryListItem[]> {
  const conditions = [eq(schema.libraryEntry.userId, userId)];
  if (filter === "liked") conditions.push(eq(schema.libraryEntry.liked, true));
  else if (filter === "saved") conditions.push(eq(schema.libraryEntry.saved, true));
  else if (filter === "all") conditions.push(sql`${schema.libraryEntry.status} is not null`);
  else conditions.push(eq(schema.libraryEntry.status, filter));

  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));

  const query = options.query?.trim();
  if (query) {
    const titleMatch = animeTitleSearchCondition(query);
    if (titleMatch) conditions.push(titleMatch);
  }

  // Eşit değerlerde son güncellenen öne geçer: liste sırası her istekte aynı kalır.
  const orderBy = (() => {
    switch (options.sort ?? "updated") {
      case "title":
        return [asc(schema.anime.displayTitle)];
      case "rating":
        return [
          sql`${schema.libraryEntry.ratingHalfSteps} desc nulls last`,
          desc(schema.libraryEntry.updatedAt),
        ];
      case "score":
        return [
          sql`${schema.anime.averageScore} desc nulls last`,
          desc(schema.libraryEntry.updatedAt),
        ];
      default:
        return [desc(schema.libraryEntry.updatedAt)];
    }
  })();

  const rows = await db
    .select({
      id: schema.anime.id,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      coverColor: schema.anime.coverColor,
      format: schema.anime.format,
      episodes: schema.anime.episodes,
      seasonYear: schema.anime.seasonYear,
      averageScore: schema.anime.averageScore,
      status: schema.libraryEntry.status,
      episodesWatched: schema.libraryEntry.episodesWatched,
      ratingHalfSteps: schema.libraryEntry.ratingHalfSteps,
    })
    .from(schema.libraryEntry)
    .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(limit);

  // İlerleme çubuğu yarım kalan bölümün gerçek konumundan gelir; tek ek sorgu, N+1 yok.
  const progress = await readUnfinishedProgress(
    userId,
    rows.map((row) => row.id),
  );

  return rows.map(({ ratingHalfSteps, status, ...rest }) => ({
    ...rest,
    status: isLibraryStatus(status) ? status : null,
    rating: ratingHalfSteps === null ? null : halfStepsToStars(ratingHalfSteps),
    progress: progress.get(rest.id) ?? null,
  }));
}

/**
 * Anime başına en son yarım bırakılan bölümün yüzdesi.
 *
 * Yalnızca gerçekten başlanmış (5 sn'den fazla) ve bitmemiş kayıtlar sayılır; böylece
 * "izlemeye başlamadım" ile "yarıda kaldım" karışmaz. Süre bilinmiyorsa yüzde üretilmez.
 */
async function readUnfinishedProgress(userId: string, animeIds: number[]): Promise<Map<number, number>> {
  const percentByAnime = new Map<number, number>();
  if (animeIds.length === 0) return percentByAnime;

  const rows = await db
    .select({
      animeId: schema.watchProgress.animeId,
      positionSec: schema.watchProgress.positionSec,
      durationSec: schema.watchProgress.durationSec,
    })
    .from(schema.watchProgress)
    .where(
      and(
        eq(schema.watchProgress.userId, userId),
        inArray(schema.watchProgress.animeId, animeIds),
        eq(schema.watchProgress.completed, false),
        // Saniye tam sayıdır: "5 sn'den fazla" demek 6 ve üzeri demektir.
        gte(schema.watchProgress.positionSec, 6),
      ),
    )
    .orderBy(desc(schema.watchProgress.updatedAt))
    .catch(() => []);

  for (const row of rows) {
    if (percentByAnime.has(row.animeId) || row.durationSec <= 1) continue;
    percentByAnime.set(row.animeId, Math.min(100, Math.round((row.positionSec / row.durationSec) * 100)));
  }
  return percentByAnime;
}

/** "Yalnızca kütüphanemdekiler" süzgeci için kimlik kümesi (takvim gibi yüzeyler). */
export async function listLibraryAnimeIds(userId: string): Promise<number[]> {
  const rows = await db
    .select({ animeId: schema.libraryEntry.animeId })
    .from(schema.libraryEntry)
    .where(eq(schema.libraryEntry.userId, userId));
  return rows.map((row) => row.animeId);
}

export type LibraryCounts = Record<LibraryFilter, number>;

/**
 * Sekme sayaçları. Tek sorguda toplanır; her sekme için ayrı sayım yapılmaz.
 * `query` verilirse sayaçlar aramaya da uyar; aksi hâlde liste 3 sonuç gösterirken sekme 120 derdi.
 */
export async function countLibrary(
  userId: string,
  viewer: ContentViewer | null,
  query?: string,
): Promise<LibraryCounts> {
  const conditions = [eq(schema.libraryEntry.userId, userId)];
  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));
  const trimmed = query?.trim();
  if (trimmed) {
    const titleMatch = animeTitleSearchCondition(trimmed);
    if (titleMatch) conditions.push(titleMatch);
  }

  const [row] = await db
    .select({
      all: sql<number>`count(*) filter (where ${schema.libraryEntry.status} is not null)::int`,
      watching: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'watching')::int`,
      completed: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'completed')::int`,
      planned: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'planned')::int`,
      on_hold: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'on_hold')::int`,
      dropped: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'dropped')::int`,
      liked: sql<number>`count(*) filter (where ${schema.libraryEntry.liked})::int`,
      saved: sql<number>`count(*) filter (where ${schema.libraryEntry.saved})::int`,
    })
    .from(schema.libraryEntry)
    .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
    .where(and(...conditions));

  return {
    all: row?.all ?? 0,
    watching: row?.watching ?? 0,
    completed: row?.completed ?? 0,
    planned: row?.planned ?? 0,
    on_hold: row?.on_hold ?? 0,
    dropped: row?.dropped ?? 0,
    liked: row?.liked ?? 0,
    saved: row?.saved ?? 0,
  };
}
