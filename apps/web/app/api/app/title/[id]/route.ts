import { NextResponse } from "next/server";
import { and, db, desc, eq, ne, or, schema, sql } from "@serialanime/db";
import { canViewItem, contentFilterFor } from "@serialanime/shared";
import { appContext, appHeaders } from "@/lib/app/session";
import { jsonError, parsePositiveInt } from "@/lib/core/http";
import { groupEpisodesBySeason } from "@/lib/anime/episodes";
import { getCommunityStats, getLibraryEntry } from "@/lib/library/library";
import { getEpisodeMediaQuick } from "@/lib/tmdb/episode-media";
import type { AnimeCardData } from "@/lib/catalog/catalog";

export const dynamic = "force-dynamic";

const MAX_EPISODES = 2000;

/** Başlık detayı: künye, bölüm listesi, topluluk puanları, izleyicinin kaydı ve benzerleri. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const id = parsePositiveInt((await context.params).id);
  if (id === null) return jsonError("invalid_id", 400);

  const { user, viewer } = await appContext(request);

  const [anime] = await db
    .select()
    .from(schema.anime)
    .where(eq(schema.anime.id, id))
    .limit(1)
    .catch(() => []);
  if (!anime) return jsonError("not_found", 404);
  if (!canViewItem(viewer, { isAdult: anime.isAdult })) return jsonError("forbidden", 403);

  const genreConditions = (anime.genres ?? []).slice(0, 3).map(
    (genre) => sql`${schema.anime.genres} @> ARRAY[${genre}]::text[]`,
  );

  const [similarRows, library, stats, progress, progressRows, airings, episodeMediaResult] = await Promise.all([
    db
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
        isAdult: schema.anime.isAdult,
        genres: schema.anime.genres,
      })
      .from(schema.anime)
      .where(and(ne(schema.anime.id, id), genreConditions.length > 0 ? or(...genreConditions) : undefined))
      .orderBy(desc(sql`coalesce(${schema.anime.popularity}, 0)`))
      .limit(36)
      .catch(() => []),
    user ? getLibraryEntry(user.id, id).catch(() => null) : Promise.resolve(null),
    getCommunityStats(id).catch(() => null),
    user
      ? db
          .select({
            episodeNumber: schema.watchProgress.episodeNumber,
            positionSec: schema.watchProgress.positionSec,
            durationSec: schema.watchProgress.durationSec,
            completed: schema.watchProgress.completed,
          })
          .from(schema.watchProgress)
          .where(and(eq(schema.watchProgress.userId, user.id), eq(schema.watchProgress.animeId, id)))
          .orderBy(desc(schema.watchProgress.updatedAt))
          .limit(1)
          .catch(() => [])
      : Promise.resolve([]),
    // Bölüm kartları: bitirilmiş bölümler işaretlenir, yarım kalanlar ilerleme çubuğu alır.
    user
      ? db
          .select({
            episodeNumber: schema.watchProgress.episodeNumber,
            positionSec: schema.watchProgress.positionSec,
            durationSec: schema.watchProgress.durationSec,
            completed: schema.watchProgress.completed,
          })
          .from(schema.watchProgress)
          .where(and(eq(schema.watchProgress.userId, user.id), eq(schema.watchProgress.animeId, id)))
          .catch(() => [])
      : Promise.resolve([]),
    // Bölüm kartlarında gerçek yayın tarihi.
    db
      .select({ episode: schema.airingSchedule.episode, airingAt: schema.airingSchedule.airingAt })
      .from(schema.airingSchedule)
      .where(eq(schema.airingSchedule.animeId, id))
      .orderBy(schema.airingSchedule.episode)
      .catch(() => []),
    // Bölüm kartları için kendine özgü kapak ve Türkçe bölüm adı (TMDB, önbelleğe alınır).
    getEpisodeMediaQuick({
      id: anime.id,
      displayTitle: anime.displayTitle,
      titleEnglish: anime.titleEnglish,
      titleRomaji: anime.titleRomaji,
      titleNative: anime.titleNative,
      seasonYear: anime.seasonYear,
      episodes: anime.episodes,
    }).catch(() => null),
  ]);

  const progressByEpisode: Record<number, { percent: number; completed: boolean }> = {};
  for (const row of progressRows) {
    progressByEpisode[row.episodeNumber] = {
      percent: row.durationSec > 0 ? Math.round((row.positionSec / row.durationSec) * 100) : 0,
      completed: row.completed,
    };
  }
  const airDates: Record<number, string> = {};
  for (const row of airings) {
    if (row.airingAt) airDates[row.episode] = row.airingAt.toISOString();
  }

  const filter = contentFilterFor(viewer);
  const similar: AnimeCardData[] = similarRows
    .filter((row) => !filter.excludeEcchi || !row.genres.includes("Ecchi"))
    .slice(0, 14)
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      coverUrl: row.coverUrl,
      coverColor: row.coverColor,
      format: row.format,
      episodes: row.episodes,
      seasonYear: row.seasonYear,
      averageScore: row.averageScore,
    }));

  const total = Math.min(anime.episodes ?? 0, MAX_EPISODES);
  const episodeNumbers = Array.from({ length: total }, (_, index) => index + 1);

  return NextResponse.json(
    {
      anime: {
        id: anime.id,
        slug: anime.slug,
        title: anime.displayTitle,
        titleRomaji: anime.titleRomaji,
        titleEnglish: anime.titleEnglish,
        titleNative: anime.titleNative,
        synopsis: anime.synopsis,
        synopsisTr: anime.synopsisTr,
        coverUrl: anime.coverUrl,
        coverColor: anime.coverColor,
        bannerUrl: anime.bannerUrl,
        format: anime.format,
        status: anime.status,
        episodes: anime.episodes,
        durationMin: anime.durationMin,
        season: anime.season,
        seasonYear: anime.seasonYear,
        startDate: anime.startDate,
        endDate: anime.endDate,
        averageScore: anime.averageScore,
        popularity: anime.popularity,
        genres: anime.genres,
        studios: anime.studios,
        isAdult: anime.isAdult,
        trailerSite: anime.trailerSite,
        trailerId: anime.trailerId,
        nextEpisode: anime.nextEpisode,
        nextAiringAt: anime.nextAiringAt,
      },
      library,
      stats,
      resume: progress[0] ?? null,
      episodeGroups: groupEpisodesBySeason(episodeNumbers),
      episodeMedia: episodeMediaResult?.entries ?? {},
      airDates,
      progress: progressByEpisode,
      watchedEpisodes: progressRows.filter((row) => row.completed).map((row) => row.episodeNumber),
      similar,
    },
    { headers: appHeaders() },
  );
}
