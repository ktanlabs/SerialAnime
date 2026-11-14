import type { MarketRarity } from "@serialanime/shared";

/** Yönetim ekranlarında nadirlik etiketlerinin tek renk kaynağı. */
export const RARITY_TEXT_CLASS: Record<MarketRarity, string> = {
  common: "text-slate-500 dark:text-slate-300",
  rare: "text-teal-600 dark:text-teal-300",
  epic: "text-rose-600 dark:text-rose-300",
  mythic: "text-amber-600 dark:text-amber-300",
};
