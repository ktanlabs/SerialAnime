"use client";

import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { BADGE_RARITY_LABELS, type BadgeDefinition, type BadgeRarity } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

interface BadgeItem extends BadgeDefinition {
  earned: boolean;
}

const RARITY_RING: Record<BadgeRarity, string> = {
  common: "ring-line",
  rare: "ring-accent",
  epic: "ring-mikan",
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
    return <div className="h-20 animate-pulse rounded-xl bg-surface-2" role="status" aria-label="Rozetler yükleniyor" />;
  }
  if (badges.length === 0) return null;

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-muted">Rozetler</h3>
      <ul className="flex flex-wrap gap-3">
        {badges.map((badge) => (
          <li key={badge.id} title={`${badge.title} — ${badge.description}${badge.earned ? "" : " (henüz kazanılmadı)"}`}>
            <span
              className={cn(
                "grid size-12 place-items-center rounded-full bg-surface-2 text-accent ring-2",
                badge.earned ? RARITY_RING[badge.rarity] : "opacity-30 ring-transparent grayscale",
              )}
              aria-hidden="true"
            >
              <Award className="size-6" strokeWidth={1.75} />
            </span>
            <span className="sr-only">
              {badge.title} ({BADGE_RARITY_LABELS[badge.rarity]}){badge.earned ? "" : " — henüz kazanılmadı"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
