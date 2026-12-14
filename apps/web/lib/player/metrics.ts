import "server-only";

import { db, schema } from "@serialanime/db";

/**
 * Oynatıcı ölçümü (Faz 0).
 *
 * Her oynatma isteğinde hangi önbellek katmanından yanıt verildiğini ve ne kadar sürdüğünü yazar.
 * Yazma bilerek Ateşle-unut'tur: ölçüm hatası oynatmayı durdurmaz, isteği geciktirmez.
 */

/**
 * Nereden yanıt verildi: kalıcı MP4 kaydı (l0), hızlı API (l1), saklanmış sayfa adresi (l2),
 * arama (cold), imzalı akış (l3).
 */
export type CacheLayer = "l0" | "l3" | "l2" | "l1" | "cold" | "none";
export type ResolveOutcome =
  | "ready"
  | "no_source"
  | "pending"
  | "blocked"
  | "unconfigured"
  | "error";

export interface ResolveMetricInput {
  animeId: number | null;
  episodeNumber: number | null;
  source: "web" | "worker" | "prefetch";
  outcome: ResolveOutcome;
  cacheLayer?: CacheLayer | null;
  durationMs: number;
  stages?: Record<string, number> | null;
}

/**
 * Sık yazılan olaylar (oynatıcı 4 saniyede bir "hazırlanıyor" der) için bellek içi kısıtlama:
 * aynı anahtar pencere dolmadan ikinci kez yazılmaz. Sunucusuz örnek başına çalışır, bu yüzden
 * ölçüm "yaklaşık"tır; amaç akış hızını görmek, birebir saymak değil.
 */
const lastWrite = new Map<string, number>();

export function recordResolveMetricThrottled(
  key: string,
  windowMs: number,
  input: ResolveMetricInput,
): void {
  const now = Date.now();
  if ((lastWrite.get(key) ?? 0) + windowMs > now) return;
  lastWrite.set(key, now);
  if (lastWrite.size > 5_000) lastWrite.clear();
  recordResolveMetric(input);
}

export function recordResolveMetric(input: ResolveMetricInput): void {
  void db
    .insert(schema.playerResolveMetric)
    .values({
      animeId: input.animeId,
      episodeNumber: input.episodeNumber,
      source: input.source,
      outcome: input.outcome,
      cacheLayer: input.cacheLayer ?? null,
      durationMs: Math.max(0, Math.round(input.durationMs)),
      stages: input.stages ?? null,
    })
    .catch(() => undefined);
}
