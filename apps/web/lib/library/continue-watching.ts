import "server-only";

import { and, db, desc, eq, gte, inArray, lte, schema, sql } from "@serialanime/db";
import { contentFilterFor, type ContentViewer } from "@serialanime/shared";

export interface ContinueWatchingItem {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  episodeNumber: number;
  positionSec: number;
  durationSec: number;
  /** İlerleme yüzdesi (0-100); süre bilinmiyorsa 0. */
  percent: number;
  /** Yayın takvimine göre yayınlanmış en son bölüm; bilinmiyorsa null. */
  latestAiredEpisode: number | null;
}

/**
 * "Kaldığın yerden devam et" rafı: yarıda bırakılmış bölümler, en son izlenen önce.
 * Anime başına yalnızca en son bölüm gösterilir ve izleyicinin 18+ filtresi burada da uygulanır.
 */
export async function listContinueWatching(
  viewer: ContentViewer | null,
  userId: string,
  limit = 10,
): Promise<ContinueWatchingItem[]> {
  const conditions = [
    eq(schema.watchProgress.userId, userId),
    eq(schema.watchProgress.completed, false),
    gte(schema.watchProgress.positionSec, 5),
  ];
  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));

  const rows = await db
    .select({
      id: schema.anime.id,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      coverColor: schema.anime.coverColor,
      episodeNumber: schema.watchProgress.episodeNumber,
      positionSec: schema.watchProgress.positionSec,
      durationSec: schema.watchProgress.durationSec,
    })
    .from(schema.watchProgress)
    .innerJoin(schema.anime, eq(schema.watchProgress.animeId, schema.anime.id))
    .where(and(...conditions))
    .orderBy(desc(schema.watchProgress.updatedAt))
    .limit(limit * 3);

  const seen = new Set<number>();
  const items: ContinueWatchingItem[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    items.push({
      ...row,
      percent: row.durationSec > 1 ? Math.min(100, Math.round((row.positionSec / row.durationSec) * 100)) : 0,
      latestAiredEpisode: null,
    });
    if (items.length === limit) break;
  }
  if (items.length === 0) return items;

  // Haftalık dizilerde "yeni bölüm yayında" bilgisi tek sorguda toplanır (N+1 yok).
  const latestAired = new Map<number, number>();
  const scheduleRows = await db
    .select({
      animeId: schema.airingSchedule.animeId,
      latest: sql<number | null>`max(${schema.airingSchedule.episode})`,
    })
    .from(schema.airingSchedule)
    .where(
      and(
        inArray(schema.airingSchedule.animeId, items.map((item) => item.id)),
        lte(schema.airingSchedule.airingAt, new Date()),
      ),
    )
    .groupBy(schema.airingSchedule.animeId)
    .catch(() => []);

  for (const row of scheduleRows) {
    const value = row.latest === null ? null : Number(row.latest);
    if (value !== null && Number.isFinite(value)) latestAired.set(row.animeId, value);
  }

  return items.map((item) => ({ ...item, latestAiredEpisode: latestAired.get(item.id) ?? null }));
}
