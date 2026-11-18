import "server-only";

import { db, eq, schema } from "@serialanime/db";
import { bridgeConfigured, readCachedStream, requestResolve } from "@/lib/player/bridge";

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

export interface AnimeScanResult {
  animeId: number;
  title: string;
  /** false ise PLAYER_GITHUB_TOKEN yok: tarama başlatılamaz, yalnızca önbellek okunur. */
  canDispatch: boolean;
  statuses: EpisodeScanStatus[];
}

export interface ScanInput {
  animeId: number;
  from: number;
  to: number;
  /** false ise yalnızca mevcut önbellek raporlanır (tarama tetiklenmez). */
  dispatch: boolean;
}

/** Tek istekte taranacak en fazla bölüm: her biri ayrı bir çözümleme işi başlatabilir. */
export const MAX_SCAN_EPISODES = 10;

async function scanEpisode(anime: { id: number; titles: string[] }, episode: number, dispatch: boolean): Promise<EpisodeScanStatus> {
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

  const dispatched = await requestResolve({ animeId: anime.id, episode, titles: anime.titles }).catch(() => false);
  return {
    episode,
    state: dispatched ? "pending" : "error",
    provider: null,
    sourceCount: 0,
    expiresAt: cached?.expiresAt.toISOString() ?? null,
  };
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
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, input.animeId))
    .limit(1);
  if (!anime) return null;

  const titles = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative].filter(
    (title): title is string => typeof title === "string" && title.trim() !== "",
  );

  const statuses: EpisodeScanStatus[] = [];
  for (let episode = input.from; episode <= input.to; episode += 1) {
    statuses.push(await scanEpisode({ id: anime.id, titles }, episode, input.dispatch));
  }

  return {
    animeId: anime.id,
    title: anime.displayTitle,
    canDispatch: bridgeConfigured(),
    statuses,
  };
}
