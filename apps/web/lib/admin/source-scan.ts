import "server-only";

import { db, eq, schema } from "@serialanime/db";
import { listEpisodeNumbers } from "@serialanime/shared";
import { bridgeConfigured, requestResolve } from "@/lib/player/bridge";

/** `bridge.ts` içindeki "çözülüyor" kilidi; kaynak sayılmaz. */
const RESOLVING = "__resolving__";

export interface ScanEpisode {
  episode: number;
  /** Oynatılabilir kaynak var mı (kilit satırı kaynak sayılmaz). */
  cached: boolean;
  sourceCount: number;
  /** Önbellekteki imzalı adreslerin son geçerlilik zamanı. */
  expiresAt: string | null;
}

export interface ScanStatus {
  anime: { id: number; title: string; slug: string; totalEpisodes: number };
  bridge: boolean;
  episodes: ScanEpisode[];
  cachedCount: number;
}

export interface ScanResult {
  requested: number;
  skipped: number;
  remaining: number;
  bridge: boolean;
  message?: string;
}

async function loadAnime(animeId: number) {
  const [row] = await db
    .select({
      id: schema.anime.id,
      slug: schema.anime.slug,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
      episodes: schema.anime.episodes,
      nextEpisode: schema.anime.nextEpisode,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1);
  return row ?? null;
}

/**
 * Bir animenin bölümleri için kaynak önbelleği durumu.
 *
 * Oynatıcı kaynakları istek üzerine çözer; bu araç aynı çözümlemeyi ÖNCEDEN yapar.
 * Böylece kullanıcı bir bölümü açtığında "kaynak bulunuyor" beklemez.
 */
export async function getScanStatus(animeId: number): Promise<ScanStatus | null> {
  const anime = await loadAnime(animeId);
  if (!anime) return null;

  const episodes = listEpisodeNumbers(anime.episodes, anime.nextEpisode);
  const rows = await db
    .select({
      episode: schema.playerStreamCache.episodeNumber,
      provider: schema.playerStreamCache.provider,
      sources: schema.playerStreamCache.sources,
      expiresAt: schema.playerStreamCache.expiresAt,
    })
    .from(schema.playerStreamCache)
    .where(eq(schema.playerStreamCache.animeId, animeId))
    .catch(() => []);

  const byEpisode = new Map<number, ScanEpisode>();
  for (const row of rows) {
    const sourceCount = Array.isArray(row.sources) ? row.sources.length : 0;
    byEpisode.set(row.episode, {
      episode: row.episode,
      cached: row.provider !== RESOLVING && sourceCount > 0,
      sourceCount,
      expiresAt: row.expiresAt.toISOString(),
    });
  }

  const list = episodes.map(
    (episode): ScanEpisode => byEpisode.get(episode) ?? { episode, cached: false, sourceCount: 0, expiresAt: null },
  );

  return {
    anime: {
      id: anime.id,
      slug: anime.slug,
      title: anime.displayTitle,
      totalEpisodes: episodes.length,
    },
    bridge: bridgeConfigured(),
    episodes: list,
    cachedCount: list.filter((episode) => episode.cached).length,
  };
}

/**
 * Verilen aralıktaki eksik bölümler için çözümleme isteği gönderir.
 *
 * GitHub Actions tetiklemesi bölüm başına bir çağrıdır; bu yüzden tek istekte küçük bir
 * parti (varsayılan 8) gönderilir. Zaten önbellekte olan bölümler atlanır; `requestResolve`
 * kendi kilidiyle aynı bölümün iki kez taranmasını engeller.
 */
export async function scanMissingSources(input: {
  animeId: number;
  from?: number | null;
  to?: number | null;
  limit?: number | null;
}): Promise<ScanResult> {
  const anime = await loadAnime(input.animeId);
  if (!anime) return { requested: 0, skipped: 0, remaining: 0, bridge: bridgeConfigured(), message: "not_found" };

  const episodes = listEpisodeNumbers(anime.episodes, anime.nextEpisode);
  if (episodes.length === 0) {
    return { requested: 0, skipped: 0, remaining: 0, bridge: bridgeConfigured(), message: "no_episodes" };
  }

  const firstEpisode = episodes[0] ?? 1;
  const lastEpisode = episodes[episodes.length - 1] ?? firstEpisode;
  const from = input.from && input.from > 0 ? input.from : firstEpisode;
  const to = input.to && input.to > 0 ? input.to : lastEpisode;
  const inRange = episodes.filter((episode) => episode >= from && episode <= to);

  const cachedRows = await db
    .select({ episode: schema.playerStreamCache.episodeNumber, provider: schema.playerStreamCache.provider, sources: schema.playerStreamCache.sources })
    .from(schema.playerStreamCache)
    .where(eq(schema.playerStreamCache.animeId, input.animeId))
    .catch(() => []);
  const cached = new Set(
    cachedRows
      .filter((row) => row.provider !== RESOLVING && Array.isArray(row.sources) && row.sources.length > 0)
      .map((row) => row.episode),
  );

  const missing = inRange.filter((episode) => !cached.has(episode));
  const limit = Math.min(Math.max(input.limit ?? 8, 1), 20);
  const batch = missing.slice(0, limit);

  if (!bridgeConfigured()) {
    return { requested: 0, skipped: missing.length, remaining: missing.length, bridge: false, message: "bridge_unconfigured" };
  }

  const titles = [anime.displayTitle, anime.titleRomaji, anime.titleEnglish, anime.titleNative].filter(
    (title): title is string => Boolean(title && title.trim()),
  );

  let requested = 0;
  let skipped = 0;
  for (const episode of batch) {
    const ok = await requestResolve({ animeId: input.animeId, episode, titles }).catch(() => false);
    if (ok) requested += 1;
    else skipped += 1;
  }

  return {
    requested,
    skipped,
    remaining: Math.max(missing.length - batch.length, 0),
    bridge: true,
  };
}
