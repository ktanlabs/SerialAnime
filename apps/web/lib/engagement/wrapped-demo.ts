import type { WrappedSummaryDto } from "@/lib/engagement/wrapped-shared";

/**
 * Örnek Wrapped: hiç izleme verisi olmayan dönemlerde tasarımı denemek için kullanılır.
 * Arayüzde her zaman "örnek veri" etiketiyle gösterilir; sunucuda saklanmaz.
 */
export function demoWrapped(periodKey: string): WrappedSummaryDto {
  return {
    periodKey,
    episodesWatched: 42,
    hoursWatched: 18.5,
    topGenre: "Aksiyon",
    topAnime: [
      { id: -1, slug: "demo-1", title: "Kılıçların Şafağı", coverUrl: null, coverColor: "#f472b6", format: "TV", episodes: 24, seasonYear: 2026, averageScore: 88 },
      { id: -2, slug: "demo-2", title: "Gece Yarısı Treni", coverUrl: null, coverColor: "#38bdf8", format: "TV", episodes: 12, seasonYear: 2026, averageScore: 84 },
      { id: -3, slug: "demo-3", title: "Sakura Günlüğü", coverUrl: null, coverColor: "#a78bfa", format: "ONA", episodes: 8, seasonYear: 2025, averageScore: 79 },
    ],
    mostActiveWeekday: 4,
    streakDays: 9,
    xpEarned: 1240,
    computedAt: new Date().toISOString(),
  };
}
