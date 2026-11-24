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
    <section aria-label="Bugünün ilk onu" className="flex flex-col gap-2.5">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.05rem] font-bold tracking-[-0.03em] sm:text-[1.35rem]">
          Bugünün ilk 10&apos;u
        </h2>
        <Link
          href="/anime?sirala=score"
          className="press -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1 text-[0.78rem] font-semibold text-muted-foreground transition-colors hover:text-foreground sm:text-[0.85rem]"
        >
          Tümü
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="rail -mx-4 gap-3 px-4 pb-1 sm:-mx-6 sm:gap-4 sm:px-6 lg:-mx-8 lg:px-8">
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
                    "select-none text-[4.9rem] leading-[0.68] font-black tracking-[-0.09em] tabular-nums [-webkit-text-stroke:2px_var(--line-strong)] text-transparent transition-colors sm:text-[6.8rem] lg:text-[7.8rem]",
                    "group-hover:text-foreground group-hover:[-webkit-text-stroke:0]",
                  )}
                >
                  {index + 1}
                </span>

                <span className="flex w-[7.75rem] flex-col gap-1.5 sm:w-[9rem]">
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
