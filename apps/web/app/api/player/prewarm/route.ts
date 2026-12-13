import { db, desc, eq, gt, schema, sql } from "@serialanime/db";
import { jsonError, jsonOk } from "@/lib/core/http";
import {
  isStreamBlocked,
  readCachedStream,
  readProviderEpisode,
  readProviderMatch,
  verifyBridgeSignature,
} from "@/lib/player/bridge";
import { providerRouting } from "@/lib/player/providers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/** Ön ısıtma listesinin üst sınırı: her bölüm bir çözümleme işi harcar. */
const MAX_ITEMS = 6;
/** Hangi süre içinde izlenenler "popüler" sayılır. */
const POPULAR_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Ön ısıtma listesi (Faz 6).
 *
 * GitHub Actions'taki zamanlanmış iş bu uç noktayı çağırır: son 14 günde en çok izlenen
 * animelerin SIRADAKİ bölümleri döner. İş bu bölümleri önceden çözer; ilk izleyici beklemez.
 * Oynatıcıyla aynı üç katmanı kullanır, ayrı bir kazıyıcı yoktur.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyBridgeSignature(raw, request.headers.get("x-bridge-signature") ?? "")) {
    return jsonError("forbidden", 403);
  }

  const popular = await db
    .select({
      animeId: schema.watchProgress.animeId,
      // Kullanıcı başına son bölüm; en yüksek bölüm sıradakini gösterir.
      episode: sql<number>`max(${schema.watchProgress.episodeNumber})::int`,
      plays: sql<number>`count(*)::int`,
    })
    .from(schema.watchProgress)
    .where(gt(schema.watchProgress.updatedAt, new Date(Date.now() - POPULAR_WINDOW_MS)))
    .groupBy(schema.watchProgress.animeId)
    .orderBy(desc(sql`count(*)`))
    .limit(24)
    .catch(() => []);

  if (popular.length === 0) return jsonOk({ items: [] });

  const rout = await providerRouting().catch(() => ({ priority: [], skip: [] }));
  const items: {
    animeId: number;
    episode: number;
    titles: string[];
    matches: unknown[];
    priority: string[];
    skip: string[];
  }[] = [];

  for (const row of popular) {
    if (items.length >= MAX_ITEMS) break;

    const rows = await db
      .select({
        id: schema.anime.id,
        episodes: schema.anime.episodes,
        displayTitle: schema.anime.displayTitle,
        titleEnglish: schema.anime.titleEnglish,
        titleRomaji: schema.anime.titleRomaji,
        titleNative: schema.anime.titleNative,
      })
      .from(schema.anime)
      .where(eq(schema.anime.id, row.animeId))
      .limit(1)
      .catch(() => []);

    const anime = rows[0];
    if (!anime) continue;

    const next = row.episode + 1;
    if (anime.episodes !== null && next > anime.episodes) continue;
    if (await isStreamBlocked(anime.id, next).catch(() => true)) continue;

    const cached = await readCachedStream(anime.id, next).catch(() => null);
    if (cached && cached.expiresAt.getTime() > Date.now()) continue;

    const matches =
      (await readProviderEpisode(anime.id, next).catch(() => null))?.matches ??
      (await readProviderMatch(anime.id).catch(() => null))?.matches ??
      [];

    const titles = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative].filter(
      (title): title is string => typeof title === "string" && title.trim() !== "",
    );
    if (titles.length === 0) continue;

    items.push({
      animeId: anime.id,
      episode: next,
      titles,
      matches,
      priority: rout.priority,
      skip: rout.skip,
    });
  }

  return jsonOk({ items });
}
