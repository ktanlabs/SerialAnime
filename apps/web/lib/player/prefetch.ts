import "server-only";

import { isStreamBlocked, readCachedStream, STREAM_SAFETY_MARGIN_MS, writeResolvedStream } from "@/lib/player/bridge";
import { FAST_LINK_TTL_MS, resolveFastEpisode } from "@/lib/player/fast-source";
import { recordResolveMetric } from "@/lib/player/metrics";
import { resolveTurkanimeEpisode } from "@/lib/player/turkanime-source";

/**
 * Sonraki bölümü önceden çöz (Faz 3).
 *
 * Bir bölüm oynarken bir sonraki bölümün kaynağı arka planda hazırlanır. Kullanıcı "sonraki"
 * dediğinde bekleme kalmaz. İstek önbellekte taze bir kaynak taşıyorsa hiçbir şey yapılmaz.
 *
 * Sıra oynatıcıyla aynı: hızlı API (katalog), sonra turkanime.to.
 */
export async function prefetchNextEpisode(input: {
  animeId: number;
  episode: number;
  /** Katalogdaki bölüm sayısı; bilinmiyorsa null. */
  episodeCount: number | null;
  titles: string[];
}): Promise<void> {
  const next = input.episode + 1;
  if (input.episodeCount !== null && next > input.episodeCount) return;

  const cached = await readCachedStream(input.animeId, next).catch(() => null);
  // Kalan ömür güvenlik payının altındaysa adres bayat: bölüme geçilmeden yenilenir.
  if (cached && cached.expiresAt.getTime() > Date.now() + STREAM_SAFETY_MARGIN_MS) return;

  if (await isStreamBlocked(input.animeId, next).catch(() => true)) return;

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

  const turkanime = await resolveTurkanimeEpisode({ titles: input.titles, episode: next }).catch(() => null);
  if (turkanime && turkanime.sources.length > 0) {
    await writeResolvedStream({
      animeId: input.animeId,
      episode: next,
      provider: turkanime.provider,
      sources: turkanime.sources,
      ttlMs: turkanime.ttlMs,
    }).catch((error: unknown) => {
      console.error(`[player] ön ısıtma kaydı yazılamadı (${input.animeId}/${next})`, error);
    });
    recordResolveMetric({
      animeId: input.animeId,
      episodeNumber: next,
      source: "prefetch",
      outcome: "ready",
      cacheLayer: "l2",
      durationMs: 0,
    });
    return;
  }

  recordResolveMetric({
    animeId: input.animeId,
    episodeNumber: next,
    source: "prefetch",
    outcome: "no_source",
    cacheLayer: "none",
    durationMs: 0,
  });
}
