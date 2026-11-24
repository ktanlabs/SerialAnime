import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { PreviewLink } from "@/components/anime/PreviewLink";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/**
 * "Bugünün ilk 10'u" — akış servislerinin en tanıdık rafı.
 *
 * Sıra numarası afişten büyüktür ve afişin soluna taşar; sayı süs değil,
 * sıralamanın kendisidir. Boş kontur normal durumdur, fareyle üzerine gelince
 * imza gradyanıyla dolar. Mobilde raf yatay kayar.
 */
export function TopTenRail({ items }: { items: AnimeCardData[] }) {
  if (items.length === 0) return null;
  const top = items.slice(0, 10);

  return (
    <section aria-label="Bugünün ilk onu" className="flex flex-col gap-3.5">
      <header className="flex items-end justify-between gap-4">
        <h2 className="text-[1.2rem] font-black tracking-[-0.035em] sm:text-[1.45rem]">Bugünün ilk onu</h2>
        <Link href="/anime?sirala=score" className="pill-link">
          Tümü
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="rail -mx-4 gap-1 px-4 pb-2 sm:-mx-6 sm:gap-2 sm:px-6 lg:-mx-8 lg:px-8">
        {top.map((anime, index) => {
          const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
          const rank = String(index + 1).padStart(2, "0");
          return (
            <li key={anime.id} className="shrink-0">
              <PreviewLink
                anime={anime}
                className="group flex items-end gap-1.5 sm:gap-2.5"
                aria-label={`${index + 1}. sırada: ${anime.title}`}
              >
                <span
                  aria-hidden="true"
                  className="relative block select-none pb-1 text-[3.4rem] font-black leading-[0.7] tracking-[-0.14em] tabular-nums sm:text-[4.8rem] lg:text-[5.6rem]"
                >
                  <span className="invisible">{rank}</span>
                  <span className="absolute inset-0 text-transparent [-webkit-text-stroke:1.5px_oklch(1_0_0/0.28)] transition-opacity duration-300 group-hover:opacity-0">
                    {rank}
                  </span>
                  <span className="aurora-text absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    {rank}
                  </span>
                </span>

                <span className="flex w-[6.25rem] flex-col gap-1.5 sm:w-[8rem]">
                  <span
                    className="poster-frame relative aspect-[2/3] overflow-hidden rounded-xl bg-muted"
                    style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                  >
                    {anime.coverUrl ? (
                      <Image
                        src={anime.coverUrl}
                        alt=""
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 152px, 122px"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                      />
                    ) : null}
                  </span>
                  <span className="min-w-0 px-0.5">
                    <span className="line-clamp-2 min-h-[2.5em] text-[0.75rem] font-medium leading-snug tracking-[-0.01em] sm:text-[0.8125rem]">
                      {anime.title}
                    </span>
                    {meta ? (
                      <span className="mt-0.5 block truncate text-[0.6875rem] font-medium text-muted-foreground">
                        {meta}
                      </span>
                    ) : null}
                  </span>
                </span>
              </PreviewLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
