import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

/**
 * "Bugünün ilk 10'u" — yayın platformlarının en tanıdık rafı.
 *
 * Sıra numarası afişin yanında, afişten büyük durur; numara süs değil, sıralamanın
 * kendisidir. Mobilde raf yatay kayar, masaüstünde aynı düzen genişler. Kart
 * bağlantısının tek hedefi vardır: anime sayfası.
 */
export function TopTenRail({ items }: { items: AnimeCardData[] }) {
  if (items.length === 0) return null;
  const top = items.slice(0, 10);

  return (
    <section aria-label="Bugünün ilk onu" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="text-[1.2rem] font-semibold tracking-[-0.03em] sm:text-[1.35rem]">
            Bugünün ilk 10&apos;u
          </h2>
          <p className="text-xs text-muted-foreground sm:text-[0.8rem]">Topluluğun izleme verisinden</p>
        </div>
        <Link
          href="/anime?sirala=score"
          className="press -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1.5 text-[0.8rem] font-medium text-muted-foreground transition-colors hover:text-foreground sm:text-[0.85rem]"
        >
          Tümü
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="rail gap-3 pb-1 sm:gap-4">
        {top.map((anime, index) => {
          const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
          return (
            <li key={anime.id} className="shrink-0">
              <Link
                href={`/anime/${anime.slug}`}
                className="press group flex h-full items-center gap-2 sm:gap-3"
                aria-label={`${index + 1}. sırada: ${anime.title}`}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "select-none text-[4.75rem] leading-[0.72] font-black tracking-[-0.08em] tabular-nums [-webkit-text-stroke:2px_var(--line-strong)] text-transparent transition-colors sm:text-[6.5rem] lg:text-[7.5rem]",
                    "group-hover:text-foreground group-hover:[-webkit-text-stroke:0]",
                  )}
                >
                  {index + 1}
                </span>

                <span className="flex w-[7.5rem] flex-col gap-1.5 sm:w-[9rem]">
                  <span
                    className="poster relative aspect-[2/3] overflow-hidden bg-muted"
                    style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                  >
                    {anime.coverUrl ? (
                      <Image
                        src={anime.coverUrl}
                        alt=""
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 144px, 120px"
                        className="object-cover"
                      />
                    ) : null}
                  </span>
                  <span className="line-clamp-2 min-h-[2.6em] px-0.5 text-[0.78rem] leading-snug font-medium">
                    {anime.title}
                  </span>
                  {meta ? (
                    <span className="truncate px-0.5 text-[0.68rem] text-muted-foreground">{meta}</span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
