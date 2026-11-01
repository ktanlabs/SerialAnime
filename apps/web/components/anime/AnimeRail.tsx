import type { ReactNode } from "react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeRailProps {
  title: string;
  items: AnimeCardData[];
  /** Liste boşsa gösterilecek metin. */
  emptyText: string;
  action?: ReactNode;
  /** İlk raf için: ilk kartlar öncelikli yüklenir. */
  prioritizeFirst?: boolean;
}

/** Yatay kaydırmalı raf. Yalnızca CSS scroll-snap kullanır (JS yok, kaydırma akıcı). */
export function AnimeRail({ title, items, emptyText, action, prioritizeFirst = false }: AnimeRailProps) {
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {items.length === 0 ? (
        <p className="mt-3 rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          {emptyText}
        </p>
      ) : (
        <ul className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((anime, index) => (
            <li key={anime.id} className="shrink-0">
              <AnimeCard anime={anime} priority={prioritizeFirst && index < 3} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
