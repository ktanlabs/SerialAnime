import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Minus } from "lucide-react";
import { GENRE_LABELS } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

/** Podyum sırası: ikinci solda, birinci ortada, üçüncü sağda. */
const PODIUM_ORDER = [1, 0, 2] as const;

/**
 * "Bu haftanın Top 10'u" — fotoğraftaki iki katmanlı düzen.
 *
 * İlk üç sıra afiş podyumudur: numara afişin üstünde, başlık alt şeritte.
 * Birinci sıra ortada ve bir tık büyüktür, vurgu çerçevesi taşır. Dördüncüden
 * onuncuya kadar satırlar ince kartlardadır: numara, afiş, başlık, türler.
 */
export function TopTenRail({ items }: { items: AnimeCardData[] }) {
  if (items.length === 0) return null;
  const top = items.slice(0, 10);
  const podium = PODIUM_ORDER.flatMap((position) => {
    const anime = top[position];
    return anime ? [{ anime, rank: position }] : [];
  });
  const rest = top.slice(3);

  return (
    <section aria-label="Bu haftanın ilk onu" className="flex min-w-0 flex-col gap-4">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="screen-head">Bu Haftanın Top 10&apos;u</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Son 7 günde en çok izlenenler</p>
        </div>
        <Link href="/anime" className="chip">
          Tümü
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      <ol className="grid grid-cols-[1fr_1.16fr_1fr] items-end gap-2">
        {podium.map(({ anime, rank }) => (
          <li key={anime.id} className="min-w-0">
            <Link
              href={`/anime/${anime.slug}`}
              aria-label={`${rank + 1}. sırada: ${anime.title}`}
              className={cn(
                "press group relative block overflow-hidden rounded-surface border bg-muted",
                rank === 0
                  ? "aspect-[2/3] shadow-[0_0_0_2px_var(--primary),0_16px_36px_-16px_var(--primary)]"
                  : "aspect-[2/3]",
              )}
            >
              {anime.coverUrl ? (
                <Image
                  src={anime.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="(min-width: 640px) 220px, 33vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              ) : null}

              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.9)_0%,oklch(0_0_0/0.25)_44%,transparent_70%)]"
              />

              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-1.5 top-0 font-black leading-none tracking-[-0.08em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]",
                  rank === 0 ? "text-[3.4rem]" : "text-[2.6rem]",
                )}
              >
                {rank + 1}
              </span>

              <span
                className={cn(
                  "absolute inset-x-0 bottom-0 px-2 pb-2.5 text-center font-semibold leading-[1.2] text-white [text-shadow:0_1px_3px_oklch(0_0_0/0.8)]",
                  rank === 0 ? "text-[0.9375rem]" : "text-[0.8125rem]",
                )}
              >
                <span className="block max-h-[2.4em] overflow-hidden">{anime.title}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {rest.length > 0 ? (
        <ol className="flex flex-col gap-1.5">
          {rest.map((anime, index) => {
            const rank = index + 4;
            const genres = (anime.genres ?? [])
              .slice(0, 2)
              .map((genre) => GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre)
              .join(" · ");
            return (
              <li key={anime.id} className="min-w-0">
                <Link
                  href={`/anime/${anime.slug}`}
                  className="press flex items-center gap-3 rounded-surface border bg-card px-2 py-2 transition-colors hover:bg-accent"
                >
                  <span className="w-6 shrink-0 text-center text-[1.35rem] font-black leading-none tabular-nums text-muted-foreground/70">
                    {rank}
                  </span>

                  <span
                    className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-muted"
                    style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                  >
                    {anime.coverUrl ? (
                      <Image src={anime.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[0.875rem] font-semibold leading-snug">
                      {anime.title}
                    </span>
                    {genres ? (
                      <span className="mt-0.5 block truncate text-[0.7rem] text-muted-foreground">
                        {genres}
                      </span>
                    ) : null}
                  </span>

                  <Minus className="size-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}
