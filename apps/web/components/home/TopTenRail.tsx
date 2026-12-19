"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { RailScroller } from "@/components/ui/RailScroller";

export function TopTenRail({ items }: { items: AnimeCardData[] }) {
  const [brokenIds, setBrokenIds] = useState<Set<number>>(() => new Set());
  if (items.length === 0) return null;
  const top = items.slice(0, 10);

  return (
    <section aria-label="Bu haftanın ilk onu" className="flex min-w-0 flex-col gap-3.5">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-[-0.025em] sm:text-xl">
            Bu Haftanın Top 10&apos;u
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Son 7 günde en çok izlenen seriler
          </p>
        </div>
        <Link href="/anime?sirala=popularity" className="section-link shrink-0">
          Tümü
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </header>

      <RailScroller label="Bu haftanın ilk onu" className="gap-4 sm:gap-6">
        {top.map((anime, index) => {
          const rank = index + 1;
          const broken = brokenIds.has(anime.id);
          return (
            <li key={anime.id} className="shrink-0">
              <Link
                href={`/anime/${anime.slug}`}
                aria-label={`${rank}. sırada: ${anime.title}`}
                className="group relative flex items-end outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span
                  aria-hidden="true"
                  className="top-rank-num -mr-4 z-0 shrink-0 transition-transform duration-300 group-hover:-translate-x-0.5 sm:-mr-6"
                >
                  {rank}
                </span>

                <span
                  className="relative z-10 block aspect-[2/3] w-[7.25rem] overflow-hidden rounded-surface bg-card shadow-float transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.03] sm:w-[8.75rem] lg:w-[9.75rem]"
                  style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                >
                  {anime.coverUrl && !broken ? (
                    <Image
                      src={anime.coverUrl}
                      alt=""
                      fill
                      unoptimized
                      referrerPolicy="no-referrer"
                      sizes="(min-width: 1024px) 160px, 128px"
                      onError={() => {
                        setBrokenIds((prev) => {
                          if (prev.has(anime.id)) return prev;
                          const next = new Set(prev);
                          next.add(anime.id);
                          return next;
                        });
                      }}
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-end bg-gradient-to-br from-primary/25 via-secondary to-card p-2.5 text-xs font-semibold text-foreground">
                      {anime.title}
                    </span>
                  )}

                  <span aria-hidden="true" className="cinema-scrim-card pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-90" />
                  <span className="absolute inset-x-0 bottom-0 px-2 pb-2 text-[0.75rem] font-semibold leading-tight text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
                    <span className="line-clamp-2">{anime.title}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </RailScroller>
    </section>
  );
}
