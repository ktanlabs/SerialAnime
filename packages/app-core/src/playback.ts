import { formatClock } from "./format";

/**
 * Oynatma yardımcıları. Kaynak, sitenin `/api/player/stream` uç noktasından gelir
 * (hak sahipliği kaydı + imzalı medya yolu); uygulama kendi akışını üretmez.
 */

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

/** Uyku zamanlayıcısı seçenekleri (dakika). */
export const SLEEP_TIMER_OPTIONS = [0, 15, 30, 45, 60] as const;

/** Bölüm başlığı: "12. bölüm". */
export function episodeLabel(episode: number): string {
  return `${episode}. bölüm`;
}

/** Kalan süre: "-12:40". */
export function remainingLabel(duration: number, position: number): string {
  return `-${formatClock(Math.max(0, duration - position))}`;
}

/** Bölümün yüzde kaçının izlendiği (0–100). */
export function watchedPercent(position: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((position / duration) * 100)));
}
