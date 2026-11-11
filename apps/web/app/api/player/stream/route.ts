import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { mediaPath } from "@/lib/player/sign";
import { resolveEpisode, weebBaseUrl } from "@/lib/player/weeb";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Kaynak araması sağlayıcı gecikmesine bağlı; Vercel varsayılanı (10 sn) kısa kalabilir.
export const maxDuration = 30;

const MAX_EPISODE = 5000;

/**
 * Bölüm akışını weeb-cli üzerinden çözer. Tarayıcıya kaynak sunucunun adresini değil,
 * kendi imzalı proxy yolumuzu verir (`/api/player/media`) — böylece Referer/CORS sorunu kalkar
 * ve adresler dışarıya açık bir vekile dönüşmez.
 */
export async function GET(request: Request) {
  if (!weebBaseUrl()) return jsonError("player_unconfigured", 503);

  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), MAX_EPISODE);
  if (animeId === null || episode === null) return jsonError("invalid_request", 400);

  const user = await getSessionUser();
  const viewer = user?.viewer ?? null;

  const rows = await db
    .select({
      id: schema.anime.id,
      isAdult: schema.anime.isAdult,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
      seasonYear: schema.anime.seasonYear,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const anime = rows[0];
  if (!anime) return jsonError("not_found", 404);
  if (!canViewItem(viewer, { isAdult: anime.isAdult })) return jsonError("forbidden", 403);

  const titles = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative].filter(
    (title): title is string => typeof title === "string" && title.trim() !== "",
  );

  const resolved = await resolveEpisode({ titles, year: anime.seasonYear, episode }).catch(() => null);
  if (!resolved) return jsonError("no_source", 404);

  return jsonOk({
    provider: resolved.provider,
    sources: resolved.sources.map((source) => ({
      url: mediaPath(source.upstream, source.referer),
      type: source.type,
      quality: source.quality,
      server: source.server,
    })),
    subtitles: resolved.subtitles.map((subtitle) => ({
      url: mediaPath(subtitle.url, null),
      label: subtitle.label,
      lang: subtitle.lang,
    })),
  });
}
