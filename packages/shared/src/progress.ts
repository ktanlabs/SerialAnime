import { fail, ok, type Result } from "./result";

/** Bir bölüm, izlenen süre bu orana ulaşınca "izlendi" sayılır (XP ve kütüphane ilerlemesi buna bağlıdır). */
export const EPISODE_COMPLETE_THRESHOLD = 0.8;
const MAX_DURATION_SEC = 6 * 3600;

export type ProgressError = "not_number" | "bad_duration" | "bad_position";

export interface ProgressInput {
  positionSec: number;
  durationSec: number;
}

/** Oynatıcıdan gelen konum/süreyi doğrular ve tam saniyeye yuvarlar. Süreyi biraz aşan konum (yuvarlama) kırpılır. */
export function validateProgress(positionSec: unknown, durationSec: unknown): Result<ProgressInput, ProgressError> {
  if (typeof positionSec !== "number" || typeof durationSec !== "number") return fail("not_number");
  if (!Number.isFinite(positionSec) || !Number.isFinite(durationSec)) return fail("not_number");

  const duration = Math.round(durationSec);
  if (duration < 1 || duration > MAX_DURATION_SEC) return fail("bad_duration");
  if (positionSec < 0) return fail("bad_position");

  return ok({ positionSec: Math.min(Math.round(positionSec), duration), durationSec: duration });
}

export function progressFraction(input: ProgressInput): number {
  return input.durationSec <= 0 ? 0 : Math.min(input.positionSec / input.durationSec, 1);
}

export function isEpisodeComplete(input: ProgressInput): boolean {
  return progressFraction(input) >= EPISODE_COMPLETE_THRESHOLD;
}

/**
 * Bölüm numaraları. Toplam biliniyorsa 1…toplam; yayındaki ve toplamı bilinmeyen animede
 * sıradaki bölüme kadar yayınlanmış olanlar (sıradaki − 1). Hiçbiri yoksa boş liste.
 */
export function listEpisodeNumbers(total: number | null, nextAiringEpisode: number | null): number[] {
  const last = total !== null && total > 0 ? total : nextAiringEpisode !== null ? nextAiringEpisode - 1 : 0;
  const capped = Math.min(Math.max(last, 0), 5000);
  return Array.from({ length: capped }, (_, index) => index + 1);
}

/** Uzun animeleri (yüzlerce bölüm) 50'lik aralıklara böler. */
export function episodeRanges(episodes: readonly number[], size = 50): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < episodes.length; i += size) {
    const chunk = episodes.slice(i, i + size);
    ranges.push({ start: chunk[0] as number, end: chunk[chunk.length - 1] as number });
  }
  return ranges;
}

/** "Kaldığın yerden devam": izlenen bölümden sonraki bölüm; hepsi izlendiyse null. */
export function nextEpisodeToWatch(episodesWatched: number, available: readonly number[]): number | null {
  return available.find((episode) => episode > episodesWatched) ?? null;
}
