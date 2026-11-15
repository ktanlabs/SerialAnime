import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { SectionHeader } from "@/components/ui/kit";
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
 * Yatay kaydırmalı raf — yalnızca CSS scroll-snap (JS yok).
 * Başlık satırı, bağlantı ve boş durum tüm raflarda aynı görünür.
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
    <section aria-label={title} className="flex flex-col gap-3">
      <SectionHeader
        title={title}
        eyebrow={eyebrow}
        tone={tone}
        action={
          action ??
          (href ? (
            <Link
              href={href}
              className="press -mr-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {actionLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null)
        }
      />

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <ul className="rail -mx-3 px-3 pb-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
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
