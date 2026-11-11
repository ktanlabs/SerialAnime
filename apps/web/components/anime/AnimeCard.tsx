import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeCardProps {
  anime: AnimeCardData;
  /** İlk ekrandaki kartlar için `true` (LCP). */
  priority?: boolean;
  /** Izgara içinde: kart sütun genişliğini doldurur (raf için sabit genişlik korunur). */
  fluid?: boolean;
  /** Sıralı rafta kartın sırası (ör. trend listesinde 1, 2, 3…). */
  rank?: number;
}

/**
 * 2:3 kapak kartı. Kapak yüklenene kadar AniList'in ana rengi görünür (yer tutucu).
 * Masaüstünde fareyle üzerine gelince hafifçe kalkar; mobilde dokunuşta küçülür (yalnızca transform).
 */
export function AnimeCard({ anime, priority = false, fluid = false, rank }: AnimeCardProps) {
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <Link
      href={`/anime/${anime.slug}`}
      className={cn("group flex flex-col gap-2", fluid ? "w-full" : "w-[8.5rem] shrink-0 sm:w-36")}
    >
      <div
        className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-surface-2 shadow-sm ring-1 ring-line transition-transform duration-200 will-change-transform group-hover:-translate-y-1 group-hover:shadow-card group-active:scale-[0.98]"
        style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
      >
        {anime.coverUrl ? (
          <Image
            src={anime.coverUrl}
            alt=""
            fill
            sizes="(min-width: 640px) 144px, 136px"
            priority={priority}
            unoptimized
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : null}
        {score ? (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[0.7rem] font-bold text-white backdrop-blur-sm">
            <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
            {score}
          </span>
        ) : null}
        {rank ? (
          <span
            className={cn(
              "absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full text-[0.7rem] font-black tabular-nums backdrop-blur-sm",
              rank <= 3 ? "bg-accent text-accent-fg shadow-sm" : "bg-black/65 text-white",
            )}
            aria-label={`${rank}. sırada`}
          >
            {rank}
          </span>
        ) : null}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[0.82rem] font-semibold leading-snug sm:text-sm">{anime.title}</p>
        {meta ? <p className="mt-0.5 text-xs text-muted">{meta}</p> : null}
      </div>
    </Link>
  );
}
