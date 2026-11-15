"use client";

import { useEffect, useState } from "react";
import { BADGE_RARITY_LABELS, type BadgeDefinition, type BadgeRarity } from "@serialanime/shared";
import { BadgeArt } from "@/components/gamification/BadgeArt";
import { cn } from "@/lib/core/cn";

interface BadgeItem extends BadgeDefinition {
  earned: boolean;
}

const RARITY_TEXT: Record<BadgeRarity, string> = {
  common: "text-slate-500 dark:text-slate-300",
  rare: "text-teal-600 dark:text-teal-300",
  epic: "text-rose-600 dark:text-rose-300",
  legendary: "text-amber-600 dark:text-amber-300",
};

/** Kazanılan (ve henüz kazanılmamış, soluk) rozetlerin vitrini. Yalnızca kendi profilinde gösterilir. */
export function BadgeShelf() {
  const [badges, setBadges] = useState<BadgeItem[] | null>(null);

  useEffect(() => {
    fetch("/api/badges", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ badges: BadgeItem[] }>) : Promise.reject()))
      .then((data) => setBadges(data.badges))
      .catch(() => setBadges([]));
  }, []);

  if (badges === null) {
    return <div className="h-24 animate-pulse rounded-xl bg-muted" role="status" aria-label="Rozetler yükleniyor" />;
  }
  if (badges.length === 0) return null;

  const earnedCount = badges.filter((badge) => badge.earned).length;

  return (
    <section aria-labelledby="badge-shelf-title">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 id="badge-shelf-title" className="text-sm font-semibold text-muted-foreground">
          Rozetler
        </h3>
        <p className="text-xs tabular-nums text-muted-foreground">
          <span className="font-semibold text-foreground">{earnedCount}</span> / {badges.length} kazanıldı
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {badges.map((badge) => (
          <li
            key={badge.id}
            className={cn(
              "flex min-w-0 items-center gap-2.5 rounded-xl border p-2 transition-colors",
              badge.earned ? "border-border bg-card" : "border-dashed border-border bg-muted/50",
            )}
          >
            <BadgeArt symbol={badge.symbol} rarity={badge.rarity} earned={badge.earned} size={40} />
            <div className="min-w-0">
              <p className="truncate text-[0.8rem] font-semibold leading-tight">{badge.title}</p>
              <p className={cn("truncate text-[0.65rem] font-bold uppercase tracking-wide", RARITY_TEXT[badge.rarity], !badge.earned && "text-muted-foreground")}>
                {BADGE_RARITY_LABELS[badge.rarity]}
              </p>
              <p className="truncate text-[0.65rem] text-muted-foreground">
                {badge.earned ? badge.description : `${badge.threshold} kez gerekli`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
