"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Maximize2, Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { AnimeCardQuickAction } from "@/components/anime/AnimeCardQuickAction";
import { useAnimePreview } from "@/components/anime/AnimePreviewProvider";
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
}

/**
 * 2:3 afiş kartı — akış servisi rafının temel taşı.
 *
 * Afiş geniş yarıçaplıdır ve çerçevesizdir: kartı sayfadan ayıran şey çizgi değil
 * görselin kendisi, iç ışığı ve fareyle havaya kalkması. Hover'da afiş hafifçe
 * büyür, üzerinden ışık geçer ve ortada kapsül oynat düğmesi belirir. Dokunmatikte
 * hareket yoktur; başlık ve künye her zaman afişin altında okunur.
 *
 * Metin alanı iki satıra sabittir: rafın bütün kartları aynı yükseklikte kalır.
 */
export function AnimeCard({ anime, priority = false, fluid = false, rank, hideQuickAction = false }: AnimeCardProps) {
  const reduceMotion = useReducedMotion();
  // Ana sayfada kart tıklaması önce alt önizlemeyi açar; sağlayıcı yoksa bağlantı normal çalışır.
  const preview = useAnimePreview();
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;

  return (
    <motion.div
      className={cn("group relative", fluid ? "w-full min-w-0" : "w-[8rem] shrink-0 sm:w-[9.5rem] lg:w-[10.5rem]")}
      whileHover={reduceMotion ? undefined : { y: -6 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Link
        href={`/anime/${anime.slug}`}
        aria-haspopup={preview ? "dialog" : undefined}
        aria-label={preview ? `${anime.title} — hızlı önizleme` : undefined}
        onClick={
          preview
            ? (event) => {
                // Yeni sekmede açma gibi tarayıcı kısayolları bozulmaz.
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                preview.open(anime);
              }
            : undefined
        }
        className="block rounded-xl"
      >
        <div
          className="poster-frame poster-shine relative aspect-[2/3] overflow-hidden rounded-xl bg-muted"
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
              className="object-cover transition-transform duration-[650ms] ease-out group-hover:scale-[1.06]"
            />
          ) : null}

          {/* Hover'da ortada beliren kapsül: tıklama önce önizlemeyi açar. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <span className="grid size-12 scale-75 place-items-center rounded-full bg-white/95 text-black shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)] transition-transform duration-300 ease-out group-hover:scale-100">
              <Maximize2 className="size-4" aria-hidden="true" />
            </span>
          </span>

          {score ? (
            <span className="absolute left-2 top-2 inline-flex h-7 items-center gap-1 rounded-full bg-black/70 px-2 text-[0.75rem] font-bold tabular-nums text-white ring-1 ring-white/20">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              <span className="sr-only">Puan</span>
              {score}
            </span>
          ) : null}

          {rank ? (
            <span
              className="absolute bottom-2 left-2 grid size-7 place-items-center rounded-full bg-black/60 text-[0.72rem] font-black tabular-nums text-white ring-1 ring-white/15 backdrop-blur-md"
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}
        </div>

        <div className="min-w-0 px-0.5 pt-2">
          <p className="line-clamp-2 min-h-[2.6em] text-[0.8125rem] font-medium leading-snug tracking-[-0.01em] text-foreground/95 sm:text-[0.875rem] sm:font-semibold">
            {anime.title}
          </p>
          <p className="mt-0.5 min-h-[1.1em] truncate text-[0.6875rem] font-medium leading-[1.25] text-muted-foreground">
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
