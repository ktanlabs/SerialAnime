"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCardQuickAction } from "@/components/anime/AnimeCardQuickAction";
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
  /** Hızlı "kaydet" düğmesini gizle. */
  hideQuickAction?: boolean;
  /** 0–100 arası izleme ilerlemesi; verilirse afişin altında ince bir çubuk çizilir. */
  progress?: number | null;
}

/** Durum rozeti yalnızca izleyicinin kararını değiştiren iki durumda çizilir. */
const STATUS_ACCENTS: Record<string, { label: string; live: boolean }> = {
  RELEASING: { label: "Yayında", live: true },
  NOT_YET_RELEASED: { label: "Yakında", live: false },
};

/**
 * 2:3 afiş kartı — Unbound dili.
 *
 * Sade: afiş + puan + durum + başlık + künye. Hover'da hafif yükselme ve
 * afişte ince zoom; dokunmatikte hareket yok. Türler ve önizleme kapsülü
 * kaldırıldı; kart tıklaması doğrudan detay sayfasına gider.
 */
export function AnimeCard({
  anime,
  priority = false,
  fluid = false,
  rank,
  hideQuickAction = false,
  progress = null,
}: AnimeCardProps) {
  const reduceMotion = useReducedMotion();
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
  const accent = anime.status ? STATUS_ACCENTS[anime.status] : undefined;
  const watched = typeof progress === "number" ? Math.min(100, Math.max(0, Math.round(progress))) : null;

  return (
    <motion.div
      className={cn("group relative", fluid ? "w-full min-w-0" : "w-[7.5rem] shrink-0 sm:w-[9rem] lg:w-[10rem]")}
      whileHover={reduceMotion ? undefined : { y: -4 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Link
        href={`/anime/${anime.slug}`}
        aria-label={`${anime.title}${accent ? ` — ${accent.label}` : ""}`}
        className="block rounded-surface outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div
          className="poster-frame relative aspect-[2/3] overflow-hidden rounded-surface border bg-muted shadow-surface"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {anime.coverUrl ? (
            <Image
              src={anime.coverUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 192px, (min-width: 640px) 176px, 148px"
              priority={priority}
              unoptimized
              className="object-cover transition-transform duration-[500ms] ease-out group-hover:scale-[1.04]"
            />
          ) : null}

          {score ? (
            <span className="absolute left-2 top-2 inline-flex h-6 items-center gap-1 rounded-full bg-background/85 px-2 text-[0.7rem] font-bold tabular-nums text-foreground ring-1 ring-border backdrop-blur">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              {score}
            </span>
          ) : null}

          {accent ? (
            <span className="absolute right-2 top-2 inline-flex h-5 items-center gap-1 rounded-full bg-background/85 px-2 text-[0.6rem] font-bold text-foreground ring-1 ring-border backdrop-blur">
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", accent.live ? "bg-success" : "bg-mikan")}
              />
              {accent.label}
            </span>
          ) : null}

          {rank ? (
            <span
              className="absolute bottom-2 left-2 grid size-6 place-items-center rounded-full bg-background/85 text-[0.65rem] font-black tabular-nums text-foreground ring-1 ring-border backdrop-blur"
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}

          {watched !== null && watched > 0 ? (
            <span
              className="absolute inset-x-0 bottom-0 block h-[3px] bg-foreground/15"
              role="progressbar"
              aria-label={`${anime.title} izleme durumu`}
              aria-valuenow={watched}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="block h-full rounded-r-full bg-primary" style={{ width: `${watched}%` }} />
            </span>
          ) : null}
        </div>

        <div className="min-w-0 pt-2">
          <p className="line-clamp-2 min-h-[2.5em] text-[0.8125rem] font-medium leading-snug tracking-[-0.01em] text-foreground sm:text-[0.875rem]">
            {anime.title}
          </p>
          <p className="mt-0.5 truncate text-[0.6875rem] font-medium leading-[1.25] text-muted-foreground">
            {meta}
          </p>
        </div>
      </Link>

      {hideQuickAction ? null : (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
          <AnimeCardQuickAction animeId={anime.id} title={anime.title} />
        </div>
      )}
    </motion.div>
  );
}
