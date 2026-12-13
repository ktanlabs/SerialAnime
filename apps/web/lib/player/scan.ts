import "server-only";

import { db, eq, schema } from "@serialanime/db";
import { bridgeConfigured, readCachedStream, requestResolve } from "@/lib/player/bridge";
import { providerRouting } from "@/lib/player/providers";

/** Bir bölümde taramanın son durumu. `ready` dışındakiler oynatıcıda henüz kaynak yok demektir. */
export type ScanState = "ready" | "empty" | "pending" | "unconfigured" | "error";

export interface EpisodeScanStatus {
  episode: number;
  state: ScanState;
  /** Kaynağı çözen sağlayıcı (ör. weeb-cli çıktısındaki site adı). */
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
  /** false ise PLAYER_GITHUB_TOKEN yok: tarama başlatılamaz, yalnızca önbellek okunur. */
  canDispatch: boolean;
  statuses: EpisodeScanStatus[];
  summary: ScanSummary;
}

export interface ScanInput {
  animeId: number;
  from: number;
  to: number;
  /** false ise yalnızca mevcut önbellek raporlanır (tarama tetiklenmez). */
  dispatch: boolean;
}

/**
 * Tek istekte taranacak en fazla bölüm. Her bölüm ayrı bir çözümleme işi başlatabildiği için
 * sınır var; 50, tipik bir sezonu (ya da iki couru) tek seferde taramaya yeter.
 */
export const MAX_SCAN_EPISODES = 50;

/** Eşzamanlı GitHub tetikleme sayısı: 50 bölüm sırayla dakikalar sürerdi. */
const SCAN_CONCURRENCY = 5;

interface Routing {
  priority: string[];
  skip: string[];
}

async function scanEpisode(
  anime: { id: number; titles: string[] },
  episode: number,
  dispatch: boolean,
  routing: Routing,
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
  if (!bridgeConfigured()) {
    return { episode, state: "unconfigured", provider: null, sourceCount: 0, expiresAt: null };
  }

  const dispatched = await requestResolve({
    animeId: anime.id,
    episode,
    titles: anime.titles,
    priority: routing.priority,
    skip: routing.skip,
  }).catch(() => false);
  return {
    episode,
    state: dispatched ? "pending" : "error",
    provider: null,
    sourceCount: 0,
    expiresAt: cached?.expiresAt.toISOString() ?? null,
  };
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
 * Yönetici için toplu kaynak taraması: oynatıcının kullandığı çözümleyiciyi (GitHub Actions +
 * `player_stream_cache`) bölüm aralığı için tetikler ve her bölümün son durumunu döndürür.
 * Oynatıcıyla AYNI yolu kullanır; ayrı bir kazıyıcı yoktur, bu yüzden sonuçlar oynatıcıdakiyle aynıdır.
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

  // Tarama da aynı yönlendirmeyi kullanır: yönetici kapattığı sağlayıcı burada da denenmez.
  const routing = input.dispatch
    ? await providerRouting().catch(() => ({ priority: [], skip: [] }))
    : { priority: [], skip: [] };

  const statuses = await mapWithConcurrency(episodeNumbers, SCAN_CONCURRENCY, (episode) =>
    scanEpisode({ id: anime.id, titles }, episode, input.dispatch, routing),
  );

  return {
    animeId: anime.id,
    title: anime.displayTitle,
    coverUrl: anime.coverUrl,
    episodeCount: anime.episodes,
    canDispatch: bridgeConfigured(),
    statuses,
    summary: summarize(statuses),
  };
}
