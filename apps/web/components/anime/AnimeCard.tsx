"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCardQuickAction } from "@/components/anime/AnimeCardQuickAction";
import { formatScoreOutOfTen } from "@/lib/catalog/discover";
import { cn } from "@/lib/core/cn";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeCardProps {
  anime: AnimeCardData;
  priority?: boolean;
  fluid?: boolean;
  rank?: number;
  hideQuickAction?: boolean;
  progress?: number | null;
}

export function AnimeCard({
  anime,
  priority = false,
  fluid = false,
  rank,
  hideQuickAction = false,
  progress = null,
}: AnimeCardProps) {
  const [imageBroken, setImageBroken] = useState(false);
  const watched = typeof progress === "number" ? Math.min(100, Math.max(0, Math.round(progress))) : null;
  const score = formatScoreOutOfTen(anime.averageScore);
  const meta = [
    anime.seasonYear ? String(anime.seasonYear) : null,
    labelOf(FORMAT_LABELS, anime.format),
    anime.episodes ? `${anime.episodes} blm` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={cn(
        "group relative transition-transform duration-200 ease-out hover:-translate-y-1",
        fluid ? "w-full min-w-0" : "w-[8.5rem] shrink-0 sm:w-[9.75rem] lg:w-[11rem]",
      )}
    >
      <Link
        href={`/anime/${anime.slug}`}
        aria-label={anime.title}
        className="block rounded-surface outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div
          className="relative aspect-[2/3] overflow-hidden rounded-surface bg-card shadow-surface transition-shadow duration-200 group-hover:shadow-float"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {anime.coverUrl && !imageBroken ? (
            <Image
              src={anime.coverUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 200px, (min-width: 640px) 184px, 156px"
              priority={priority}
              unoptimized
              referrerPolicy="no-referrer"
              onError={() => setImageBroken(true)}
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex size-full items-center justify-center bg-gradient-to-br from-primary/25 via-secondary to-card p-3 text-center text-xs font-semibold text-foreground/85"
            >
              {anime.title}
            </div>
          )}

          <span
            aria-hidden="true"
            className="cinema-scrim-card pointer-events-none absolute inset-x-0 bottom-0 h-3/5 opacity-95 transition-opacity duration-200 group-hover:opacity-100"
          />

          {rank ? (
            <span
              className="absolute left-1.5 top-1 text-[1.75rem] font-black leading-none tracking-[-0.06em] text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.75)]"
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}

          <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2.5">
            {score || meta ? (
              <div className="mb-1 hidden items-center gap-1.5 text-[0.68rem] font-medium text-white/80 opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:flex">
                {score ? (
                  <span className="inline-flex items-center gap-0.5 tabular-nums font-semibold text-white">
                    <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {score}
                  </span>
                ) : null}
                {meta ? <span className="truncate">{meta}</span> : null}
              </div>
            ) : null}

            <span className="block text-[0.8125rem] font-semibold leading-[1.2] text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
              <span className="line-clamp-2">{anime.title}</span>
            </span>
          </div>

          {watched !== null && watched > 0 ? (
            <span
              className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/25"
              role="progressbar"
              aria-label={`${anime.title} izleme durumu`}
              aria-valuenow={watched}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="block h-full bg-primary" style={{ width: `${watched}%` }} />
            </span>
          ) : null}
        </div>
      </Link>

      {hideQuickAction ? null : (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
          <AnimeCardQuickAction animeId={anime.id} title={anime.title} />
        </div>
      )}
    </div>
  );
}
