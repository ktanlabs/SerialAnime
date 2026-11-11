import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { resolveEpisode } from "@/lib/player/archive";
import { RESOLVABLE_PLAYERS, extractLink } from "@/lib/player/extract";
import { mediaPath } from "@/lib/player/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Arşiv dosyası + sağlayıcı çözümü birkaç saniye sürebilir.
export const maxDuration = 30;

const MAX_EPISODE = 5000;
const MAX_EXTRACT_ATTEMPTS = 4;
const MAX_SOURCES = 3;
const MAX_EMBEDS = 8;

function playerRank(player: string): number {
  const index = (RESOLVABLE_PLAYERS as readonly string[]).indexOf(player.toUpperCase());
  return index === -1 ? RESOLVABLE_PLAYERS.length : index;
}

/**
 * Bölüm akışını TürkAnime arşivinden çözer (https://github.com/Berke-aras/turkanime-arsiv).
 *
 * Arşivdeki linkler üçüncü taraf sayfalarıdır. Kendi oynatıcımızda açılabilenler (Sibnet, Uqload)
 * doğrudan adrese çevrilip imzalı medya proxy'si üzerinden verilir; çevrilemeyen sağlayıcılar
 * `embeds` listesinde döner ve oynatıcı bunları "yeni sekmede aç" olarak gösterir.
 */
export async function GET(request: Request) {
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

  const resolved = await resolveEpisode({ titles, episode }).catch(() => null);
  if (!resolved) return jsonError("no_source", 404);

  const ranked = [...resolved.links].sort((a, b) => playerRank(a.player) - playerRank(b.player));

  const sources: Array<{ url: string; type: "hls" | "file"; quality: string | null; server: string }> = [];
  for (const link of ranked.slice(0, MAX_EXTRACT_ATTEMPTS)) {
    if (!(RESOLVABLE_PLAYERS as readonly string[]).includes(link.player.toUpperCase())) continue;
    const extracted = await extractLink(link).catch(() => null);
    if (!extracted) continue;
    sources.push({
      url: mediaPath(extracted.url, extracted.referer),
      type: extracted.type,
      quality: null,
      server: link.fansub ? `${link.player} · ${link.fansub}` : link.player,
    });
    if (sources.length >= MAX_SOURCES) break;
  }

  const embeds = ranked
    .filter((link) => !(RESOLVABLE_PLAYERS as readonly string[]).includes(link.player.toUpperCase()))
    .slice(0, MAX_EMBEDS)
    .map((link) => ({ player: link.player, url: link.url, fansub: link.fansub }));

  if (sources.length === 0 && embeds.length === 0) return jsonError("no_source", 404);

  return jsonOk({
    provider: "turkanime-arsiv",
    archiveSlug: resolved.slug,
    episodeTitle: resolved.title,
    sources,
    embeds,
  });
}
