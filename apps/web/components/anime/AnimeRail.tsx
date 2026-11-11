import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeRailProps {
  title: string;
  /** Başlığın üstündeki küçük etiket (ör. "Haftanın öne çıkanları"). */
  eyebrow?: string;
  items: AnimeCardData[];
  /** Liste boşsa gösterilecek metin. */
  emptyText: string;
  /** Sağ üstteki bağlantı; verilmezse gösterilmez. */
  href?: string;
  actionLabel?: string;
  /** Ek içerik (ör. bağlantı yerine özel düğme). */
  action?: ReactNode;
  /** İlk raf için: ilk kartlar öncelikli yüklenir. */
  prioritizeFirst?: boolean;
  /** Sıra rozeti göster (trend listeleri). */
  ranked?: boolean;
}

/**
 * Yatay kaydırmalı raf. Yalnızca CSS scroll-snap kullanır (JS yok, kaydırma akıcı).
 * Başlık satırı ve boş durum tüm raflarda aynı görünür.
 */
export function AnimeRail({
  title,
  eyebrow,
  items,
  emptyText,
  href,
  actionLabel = "Tümü",
  action,
  prioritizeFirst = false,
  ranked = false,
}: AnimeRailProps) {
  return (
    <section aria-label={title}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">{title}</h2>
        </div>
        {action ??
          (href ? (
            <Link
              href={href}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-1 text-sm font-semibold text-accent"
            >
              {actionLabel}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null)}
      </div>

      {items.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 p-4 text-sm text-muted">
          {emptyText}
        </p>
      ) : (
        <ul className="rail -mx-4 mt-3 px-4 pb-1 sm:-mx-5 sm:px-5">
          {items.map((anime, index) => (
            <li key={anime.id} className="shrink-0">
              <AnimeCard anime={anime} priority={prioritizeFirst && index < 3} rank={ranked ? index + 1 : undefined} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
