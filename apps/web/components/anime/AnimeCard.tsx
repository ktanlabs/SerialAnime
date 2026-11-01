import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";

interface AnimeCardProps {
  anime: AnimeCardData;
  /** İlk ekrandaki kartlar için `true` (LCP). */
  priority?: boolean;
}

/** 2:3 kapak kartı. Kapak yüklenene kadar AniList'in ana rengi görünür (yer tutucu). */
export function AnimeCard({ anime, priority = false }: AnimeCardProps) {
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <Link href={`/anime/${anime.slug}`} className="group flex w-32 shrink-0 snap-start flex-col gap-2 rounded-xl sm:w-36">
      <div
        className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface-2"
        style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
      >
        {anime.coverUrl ? (
          <Image
            src={anime.coverUrl}
            alt=""
            fill
            sizes="(min-width: 640px) 144px, 128px"
            priority={priority}
            unoptimized
            className="object-cover transition-transform duration-200 group-active:scale-[0.98]"
          />
        ) : null}
        {score ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">
            <Star className="size-3 fill-current" aria-hidden="true" />
            {score}
          </span>
        ) : null}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{anime.title}</p>
        {meta ? <p className="mt-0.5 text-xs text-muted">{meta}</p> : null}
      </div>
    </Link>
  );
}
