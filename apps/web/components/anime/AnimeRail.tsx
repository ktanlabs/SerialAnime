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
  /** Bölüm kimlik rengi (ana sayfada blokları ayırt eder). */
  tone?: "accent" | "success" | "mikan" | "sakura";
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
  tone,
}: AnimeRailProps) {
  return (
    <section aria-label={title}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="eyebrow mb-1 flex items-center gap-1.5">
              {tone ? (
                <span className="size-1.5 rounded-full" style={{ backgroundColor: `var(--${tone})` }} aria-hidden="true" />
              ) : null}
              {eyebrow}
            </p>
          ) : null}
          <h2 className="text-base font-semibold sm:text-[1.05rem]">{title}</h2>
        </div>
        {action ??
          (href ? (
            <Link
              href={href}
              className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-field)] px-1 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-fg"
            >
              {actionLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null)}
      </div>

      {items.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-dashed border-line p-4 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <ul className="rail -mx-3 mt-3.5 px-3 pb-1 sm:-mx-6 sm:px-6">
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
