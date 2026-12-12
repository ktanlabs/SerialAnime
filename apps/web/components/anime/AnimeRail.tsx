import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { RailScroller } from "@/components/ui/RailScroller";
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
  /**
   * Başlık satırı çizilsin mi? Ana sayfada bölüm başlığı ve "tümünü gör" bağlantısı
   * bloğun kendisinde durur; raf aynı başlığı ikinci kez yazmaz (`false`).
   */
  header?: boolean;
  /** Yatay listenin sınıfları: ana sayfada raf ekran kenarından taşar. */
  railClassName?: string;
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
  header = true,
  railClassName,
}: AnimeRailProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      {header ? (
        <SectionHeader
          title={title}
          eyebrow={eyebrow}
          tone={tone}
          action={
            action ??
            (href ? (
              <Link
                href={href}
                className="press -mr-1 inline-flex shrink-0 items-center gap-1 rounded-control px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {actionLabel}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : null)
          }
        />
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-surface border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <RailScroller label={title} className={railClassName}>
          {items.map((anime, index) => (
            <li key={anime.id} className="shrink-0">
              <AnimeCard anime={anime} priority={prioritizeFirst && index < 3} rank={ranked ? index + 1 : undefined} />
            </li>
          ))}
        </RailScroller>
      )}
    </section>
  );
}
