import "server-only";

import { db, eq, schema } from "@serialanime/db";
import { readCachedStream, writeResolvedStream } from "@/lib/player/bridge";
import { FAST_LINK_TTL_MS, resolveFastEpisode } from "@/lib/player/fast-source";
import { resolveTurkanimeEpisode } from "@/lib/player/turkanime-source";

/** Bir bölümde taramanın son durumu. `ready` dışındakiler oynatıcıda henüz kaynak yok demektir. */
export type ScanState = "ready" | "empty" | "pending" | "unconfigured" | "error";

export interface EpisodeScanStatus {
  episode: number;
  state: ScanState;
  /** Kaynağı çözen katman (ör. `ewgsta`, `turkanime`). */
  provider: string | null;
  sourceCount: number;
  /** Önbellekteki kaynak listesinin tazelik sınırı. */
  expiresAt: string | null;
}

export interface ScanSummary {
  total: number;
  ready: number;
  pending: number;
  empty: number;
  unconfigured: number;
  error: number;
}

export interface AnimeScanResult {
  animeId: number;
  title: string;
  coverUrl: string | null;
  /** Katalogdaki toplam bölüm sayısı (bilinmiyorsa null). */
  episodeCount: number | null;
  /** Tarama artık uygulama içinde çalışır; her zaman true. */
  canDispatch: boolean;
  statuses: EpisodeScanStatus[];
  summary: ScanSummary;
}

export interface ScanInput {
  animeId: number;
  from: number;
  to: number;
  /** false ise yalnızca mevcut önbellek raporlanır (tarama yapılmaz). */
  dispatch: boolean;
}

/**
 * Tek istekte taranacak en fazla bölüm. Her bölüm birkaç dış istek yapar; 50, tipik bir sezonu
 * tek seferde taramaya yeter.
 */
export const MAX_SCAN_EPISODES = 50;

/** Eşzamanlı çözümleme sayısı: 50 bölüm sırayla dakikalar sürerdi. */
const SCAN_CONCURRENCY = 4;

async function scanEpisode(
  anime: { id: number; titles: string[] },
  episode: number,
  dispatch: boolean,
): Promise<EpisodeScanStatus> {
  const cached = await readCachedStream(anime.id, episode).catch(() => null);

  if (cached) {
    const count = cached.sources.length;
    if (count > 0) {
      return {
        episode,
        state: "ready",
        provider: cached.provider,
        sourceCount: count,
        expiresAt: cached.expiresAt.toISOString(),
      };
    }
    // Boş liste = "kaynak yok" işareti. Süresi dolmadıysa yeniden taramanın anlamı yok.
    if (cached.expiresAt.getTime() > Date.now()) {
      return { episode, state: "empty", provider: null, sourceCount: 0, expiresAt: cached.expiresAt.toISOString() };
    }
  }

  if (!dispatch) {
    return { episode, state: "empty", provider: null, sourceCount: 0, expiresAt: cached?.expiresAt.toISOString() ?? null };
  }

  // Oynatıcıyla aynı sıra: hızlı API, sonra turkanime.to.
  const fast = await resolveFastEpisode({ titles: anime.titles, episode }).catch(() => null);
  if (fast && fast.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: fast.provider,
      sources: fast.sources,
      ttlMs: FAST_LINK_TTL_MS,
    }).catch(() => undefined);
    return {
      episode,
      state: "ready",
      provider: fast.provider,
      sourceCount: fast.sources.length,
      expiresAt: new Date(Date.now() + FAST_LINK_TTL_MS).toISOString(),
    };
  }

  const turkanime = await resolveTurkanimeEpisode({ titles: anime.titles, episode }).catch(() => null);
  if (turkanime && turkanime.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: turkanime.provider,
      sources: turkanime.sources,
      ttlMs: turkanime.ttlMs,
    }).catch(() => undefined);
    return {
      episode,
      state: "ready",
      provider: turkanime.provider,
      sourceCount: turkanime.sources.length,
      expiresAt: new Date(Date.now() + turkanime.ttlMs).toISOString(),
    };
  }

  return { episode, state: "empty", provider: null, sourceCount: 0, expiresAt: null };
}

/** Sıralı çalıştırma yerine sınırlı eşzamanlılık: sonuç sırası korunur. */
async function mapWithConcurrency<T, R>(items: T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await run(items[index] as T);
    }
  });
  await Promise.all(workers);
  return results;
}

function summarize(statuses: EpisodeScanStatus[]): ScanSummary {
  const summary: ScanSummary = { total: statuses.length, ready: 0, pending: 0, empty: 0, unconfigured: 0, error: 0 };
  for (const status of statuses) summary[status.state] += 1;
  return summary;
}

/**
 * Yönetici için toplu kaynak taraması: oynatıcının kullandığı çözümleyiciyi (hızlı API ve
 * turkanime.to) bölüm aralığı için çalıştırır ve her bölümün son durumunu döndürür. Oynatıcıyla
 * AYNI yolu kullanır; ayrı bir kazıyıcı yoktur, bu yüzden sonuçlar oynatıcıdakiyle aynıdır.
 */
export async function scanAnimeSources(input: ScanInput): Promise<AnimeScanResult | null> {
  const [anime] = await db
    .select({
      id: schema.anime.id,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
      coverUrl: schema.anime.coverUrl,
      episodes: schema.anime.episodes,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, input.animeId))
    .limit(1);
  if (!anime) return null;

  const titles = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative].filter(
    (title): title is string => typeof title === "string" && title.trim() !== "",
  );

  const episodeNumbers: number[] = [];
  for (let episode = input.from; episode <= input.to; episode += 1) episodeNumbers.push(episode);

  const statuses = await mapWithConcurrency(episodeNumbers, SCAN_CONCURRENCY, (episode) =>
    scanEpisode({ id: anime.id, titles }, episode, input.dispatch),
  );

  return {
    animeId: anime.id,
    title: anime.displayTitle,
    coverUrl: anime.coverUrl,
    episodeCount: anime.episodes,
    canDispatch: true,
    statuses,
    summary: summarize(statuses),
  };
}
