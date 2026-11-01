import "server-only";

import { and, db, desc, eq, schema, sql } from "@serialanime/db";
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

export interface LibraryListItem extends AnimeCardData {
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
}

/** Kullanıcının kütüphanesi. 18+ filtresi burada da uygulanır (yaş kısıtı sonradan değişse bile sızıntı olmaz). */
export async function listLibrary(
  userId: string,
  viewer: ContentViewer | null,
  filter: LibraryFilter,
  limit = 120,
): Promise<LibraryListItem[]> {
  const conditions = [eq(schema.libraryEntry.userId, userId)];
  if (filter === "liked") conditions.push(eq(schema.libraryEntry.liked, true));
  else if (filter === "saved") conditions.push(eq(schema.libraryEntry.saved, true));
  else if (filter === "all") conditions.push(sql`${schema.libraryEntry.status} is not null`);
  else conditions.push(eq(schema.libraryEntry.status, filter));

  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));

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
    .orderBy(desc(schema.libraryEntry.updatedAt))
    .limit(limit);

  return rows.map(({ ratingHalfSteps, status, ...rest }) => ({
    ...rest,
    status: isLibraryStatus(status) ? status : null,
    rating: ratingHalfSteps === null ? null : halfStepsToStars(ratingHalfSteps),
  }));
}
