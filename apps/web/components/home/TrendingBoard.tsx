import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Star, TrendingUp } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { SectionHeader } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/**
 * Trend panosu: ilk beş büyük sıralı satır, kalanlar kompakt poster ızgarası.
 * Numaralar gerçek bir sıralamayı anlatır; renk yalnızca ilk üçü işaretler.
 */
/** `header=false`: ana sayfada bölüm başlığı ve bağlantısı dış blokta durur. */
export function TrendingBoard({ items, header = true }: { items: AnimeCardData[]; header?: boolean }) {
  if (items.length === 0) {
    return (
      <section aria-label="Trend olanlar">
        {header ? <SectionHeader title="Trend" eyebrow="Bu hafta" /> : null}
        <p className="mt-3 rounded-surface border border-dashed border-border bg-foreground/[0.03] px-5 py-8 text-center text-sm text-muted-foreground">
          Katalog hazırlanıyor. Animeler kısa süre içinde burada olacak.
        </p>
      </section>
    );
  }

  const top = items.slice(0, 5);
  const rest = items.slice(5, 11);

  return (
    <section aria-label="Trend olanlar" className="flex flex-col gap-4">
      {header ? (
        <SectionHeader
          eyebrow="Bu hafta"
          title="Trend panosu"
          action={
            <Link
              href="/anime?sirala=score"
              className="press -mr-1 inline-flex shrink-0 items-center gap-1 rounded-control px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Tümü
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          }
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6">
        <ol className="divide-y divide-border border-y border-border">
          {top.map((anime, index) => {
            const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
            const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
            return (
              <li key={anime.id}>
                <Link
                  href={`/anime/${anime.slug}`}
                  className="press group flex items-center gap-3 py-2.5 pr-1 hover:bg-muted/50 sm:gap-4"
                >
                  <span
                    className={cn(
                      "w-7 shrink-0 text-center text-xl font-semibold leading-none tabular-nums sm:w-9 sm:text-2xl",
                      index === 0 ? "text-primary" : index < 3 ? "text-foreground" : "text-muted-foreground/60",
                    )}
                    aria-label={`${index + 1}. sırada`}
                  >
                    {index + 1}
                  </span>

                  <span
                    className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10 sm:w-14"
                    style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                  >
                    {anime.coverUrl ? (
                      <Image src={anime.coverUrl} alt="" fill unoptimized sizes="56px" className="object-cover" />
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-[0.92rem] font-semibold leading-tight">{anime.title}</span>
                    <span className="mt-0.5 flex items-center gap-2 truncate text-xs text-muted-foreground">
                      {meta}
                      {score ? (
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums">
                          <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                          {score}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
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
        ) : (
          <p className="hidden items-center justify-center rounded-surface border border-dashed border-border text-sm text-muted-foreground lg:flex">
            <TrendingUp className="mr-2 size-4" aria-hidden="true" />
            Sıralama bu hafta güncelleniyor.
          </p>
        )}
      </div>
    </section>
  );
}
