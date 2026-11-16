import { and, db, desc, eq, schema } from "@serialanime/db";
import { canViewItem, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { getCommunityStats, getLibraryEntry } from "@/lib/library/library";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ slug: string }>;
}

/**
 * Anime detayı — sitenin `app/anime/[slug]/page.tsx` ile aynı kaynakları kullanır:
 * katalog kaydı, kütüphane girdisi, topluluk sayaçları, son izleme konumu ve bölüm listesi.
 * 18+ kayıtlar yalnızca yetkili izleyiciye döner (`ageRestricted: true` aksi halde).
 */
export async function GET(request: Request, context: Context) {
  const slug = (await context.params).slug;
  const anilistId = parseAnimeSlugId(slug);
  if (anilistId === null) return jsonError("invalid_slug", 400);

  const user = await sessionUserFromHeaders(request.headers);
  const viewer = user?.viewer ?? null;
  const anime = await findAnimeByAnilistId(anilistId).catch(() => null);
  if (!anime) return jsonError("not_found", 404);

  if (!canViewItem(viewer, { isAdult: anime.isAdult })) {
    return jsonOk({ ageRestricted: true, signedIn: viewer !== null, anime: { id: anime.id, slug: anime.slug } });
  }

  const [entry, community, lastWatched] = await Promise.all([
    user ? getLibraryEntry(user.id, anime.id).catch(() => null) : Promise.resolve(null),
    getCommunityStats(anime.id).catch(() => ({ ratingAverage: null, ratingCount: 0, likeCount: 0, saveCount: 0 })),
    user
      ? db
          .select({
            episodeNumber: schema.watchProgress.episodeNumber,
            positionSec: schema.watchProgress.positionSec,
            durationSec: schema.watchProgress.durationSec,
            completed: schema.watchProgress.completed,
          })
          .from(schema.watchProgress)
          .where(and(eq(schema.watchProgress.userId, user.id), eq(schema.watchProgress.animeId, anime.id)))
          .orderBy(desc(schema.watchProgress.updatedAt))
          .limit(1)
          .then((rows) => rows[0] ?? null)
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const episodeNumbers = listEpisodeNumbers(anime.episodes, anime.nextEpisode);
  const hasEpisode = (episode: number) => episodeNumbers.length === 0 || episodeNumbers.includes(episode);
  const resumeAt = (() => {
    if (!lastWatched) return null;
    if (!lastWatched.completed) {
      if (lastWatched.positionSec < 5 || !hasEpisode(lastWatched.episodeNumber)) return null;
      return { episodeNumber: lastWatched.episodeNumber, positionSec: lastWatched.positionSec };
    }
    const nextEpisode = lastWatched.episodeNumber + 1;
    if (!hasEpisode(nextEpisode)) return null;
    return { episodeNumber: nextEpisode, positionSec: null };
  })();

  return jsonOk({
    ageRestricted: false,
    anime: {
      id: anime.id,
      slug: anime.slug,
      title: anime.displayTitle,
      titleRomaji: anime.titleRomaji,
      titleEnglish: anime.titleEnglish,
      titleNative: anime.titleNative,
      coverUrl: anime.coverUrl,
      coverColor: anime.coverColor,
      bannerUrl: anime.bannerUrl,
      synopsis: anime.synopsis,
      format: anime.format,
      status: anime.status,
      episodes: anime.episodes,
      nextEpisode: anime.nextEpisode,
      durationMin: anime.durationMin,
      season: anime.season,
      seasonYear: anime.seasonYear,
      averageScore: anime.averageScore,
      popularity: anime.popularity,
      genres: anime.genres ?? [],
      isAdult: anime.isAdult,
    },
    entry,
    community,
    lastWatched,
    episodeNumbers,
    resumeAt,
  });
}
