import "server-only";

import type { ProviderEpisodeMatch } from "@serialanime/db";
import {
  bridgeConfigured,
  isStreamBlocked,
  readCachedStream,
  readProviderEpisode,
  readProviderMatch,
  requestResolve,
  STREAM_SAFETY_MARGIN_MS,
  writeResolvedStream,
} from "@/lib/player/bridge";
import { FAST_LINK_TTL_MS, resolveFastEpisode } from "@/lib/player/fast-source";
import { recordResolveMetric } from "@/lib/player/metrics";
import { providerRouting } from "@/lib/player/providers";

/**
 * Sonraki bölümü önceden çöz (Faz 3).
 *
 * Bir bölüm oynarken bir sonraki bölümün kaynağı arka planda hazırlanır. Kullanıcı "sonraki"
 * dediğinde bekleme kalmaz. İstek önbellekte zaten varsa hiçbir şey yapılmaz; çözücüdeki kilit
 * aynı bölüm için ikinci iş açılmasını engeller.
 */
export async function prefetchNextEpisode(input: {
  animeId: number;
  episode: number;
  /** Katalogdaki bölüm sayısı; bilinmiyorsa null. */
  episodeCount: number | null;
  titles: string[];
  /** Elde hazır sağlayıcı adresleri (L2). Boşsa L1 denenir. */
  matches: ProviderEpisodeMatch[];
}): Promise<void> {
  if (!bridgeConfigured()) return;

  const next = input.episode + 1;
  if (input.episodeCount !== null && next > input.episodeCount) return;

  const cached = await readCachedStream(input.animeId, next).catch(() => null);
  // Kalan ömür güvenlik payının altındaysa adres bayat: bölüme geçilmeden yenilenir.
  if (cached && cached.expiresAt.getTime() > Date.now() + STREAM_SAFETY_MARGIN_MS) return;

  if (await isStreamBlocked(input.animeId, next).catch(() => true)) return;

  /*
   * Önce L1 (hızlı API): iki JSON isteğiyle kalıcı MP4 adresi bulunur. Bu yol çalışırsa GitHub
   * Actions hiç tetiklenmez — Actions yalnızca alt katmanlar için son çare kalır.
   */
  const fast = await resolveFastEpisode({ titles: input.titles, episode: next }).catch(() => null);
  if (fast && fast.sources.length > 0) {
    await writeResolvedStream({
      animeId: input.animeId,
      episode: next,
      provider: fast.provider,
      sources: fast.sources,
      ttlMs: FAST_LINK_TTL_MS,
    }).catch((error: unknown) => {
      console.error(`[player] ön ısıtma kaydı yazılamadı (${input.animeId}/${next})`, error);
    });
    recordResolveMetric({
      animeId: input.animeId,
      episodeNumber: next,
      source: "prefetch",
      outcome: "ready",
      cacheLayer: "l1",
      durationMs: 0,
    });
    return;
  }

  const matches =
    input.matches.length > 0
      ? input.matches
      : ((await readProviderEpisode(input.animeId, next).catch(() => null))?.matches ??
        (await readProviderMatch(input.animeId).catch(() => null))?.matches ??
        []);

  const routing = await providerRouting().catch(() => ({ priority: [], skip: [] }));

  const dispatched = await requestResolve({
    animeId: input.animeId,
    episode: next,
    titles: input.titles,
    matches,
    priority: routing.priority,
    skip: routing.skip,
  }).catch(() => false);

  recordResolveMetric({
    animeId: input.animeId,
    episodeNumber: next,
    source: "prefetch",
    outcome: dispatched ? "pending" : "error",
    cacheLayer: matches.length > 0 ? "l2" : "cold",
    durationMs: 0,
  });
}
