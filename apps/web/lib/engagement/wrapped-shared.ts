import type { AnimeCardData } from "@/lib/catalog/catalog";

/** 0 = Pazartesi … 6 = Pazar (bkz. `lib/engagement/wrapped.ts` — Postgres `isodow`'dan türetilir). */
export const WEEKDAY_LABELS_TR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"] as const;

/** `WrappedSummary`'nin istemciye giden hali (sunucu tipini istemci bileşenine taşımamak için). */
export interface WrappedSummaryDto {
  periodKey: string;
  episodesWatched: number;
  hoursWatched: number;
  topGenre: string | null;
  topAnime: AnimeCardData[];
  mostActiveWeekday: number | null;
  streakDays: number;
  xpEarned: number;
  computedAt: string;
}
