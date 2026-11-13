import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Star, TrendingUp } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { cn } from "@/lib/core/cn";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/**
 * Haftanın trend panosu: ilk beş büyük sıralı satır, kalanlar kompakt poster ızgarası.
 * Numaralar gerçek bir sıralamayı anlatır (dekorasyon değil), bu yüzden büyük ve okunaklıdır.
 */
export function TrendingBoard({ items }: { items: AnimeCardData[] }) {
  if (items.length === 0) {
    return (
      <section aria-label="Trend olanlar" className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface/70 px-5 py-10 text-center">
        <p className="font-semibold">Katalog hazırlanıyor</p>
        <p className="mt-1 text-sm text-muted">Animeler kısa süre içinde burada olacak.</p>
      </section>
    );
  }

  const top = items.slice(0, 5);
  const rest = items.slice(5, 11);

  return (
    <section aria-label="Trend olanlar" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <TrendingUp className="size-3.5 text-accent" aria-hidden="true" />
            Bu hafta
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Trend panosu</h2>
        </div>
        <Link href="/anime?sirala=skor" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-accent">
          Tüm animeler
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
        <ol className="flex flex-col gap-2">
          {top.map((anime, index) => {
            const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
            const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
            return (
              <li key={anime.id}>
                <Link
                  href={`/anime/${anime.slug}`}
                  className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2.5 pr-3 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft/20 sm:gap-4"
                >
                  <span
                    className={cn(
                      "w-9 shrink-0 text-center font-display text-2xl font-black tabular-nums leading-none sm:w-11 sm:text-3xl",
                      index === 0 ? "text-accent" : index < 3 ? "text-fg" : "text-muted/60",
                    )}
                    aria-label={`${index + 1}. sırada`}
                  >
                    {index + 1}
                  </span>

                  <span
                    className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.55rem)] bg-surface-2 sm:w-14"
                    style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                  >
                    {anime.coverUrl ? (
                      <Image src={anime.coverUrl} alt="" fill unoptimized sizes="56px" className="object-cover" />
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-display text-[0.98rem] font-bold leading-tight">{anime.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{meta}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="block h-1 w-full max-w-28 overflow-hidden rounded-full bg-surface-2">
                        <span
                          className="accent-gradient block h-full rounded-full"
                          style={{ width: `${Math.max(12, Math.round(((anime.averageScore ?? 50) / 100) * 100))}%` }}
                        />
                      </span>
                      {score ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold tabular-nums">
                          <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                          {score}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <ChevronRight
                    className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ol>

        {rest.length > 0 ? (
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {rest.map((anime, index) => (
              <AnimeCard key={anime.id} anime={anime} fluid rank={index + 6} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
