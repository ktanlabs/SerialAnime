"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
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

/**
 * 2:3 afiş kartı — fotoğraftaki sade kart.
 *
 * Tek yüzey: afiş, altına inen ince perde ve afişin üstüne binen başlık.
 * Kartın altında ikinci bir metin satırı yoktur. Sıra numarası ve izleme
 * ilerlemesi afişin üzerinde durur; kaydet düğmesi köşede kalır.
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
  const watched = typeof progress === "number" ? Math.min(100, Math.max(0, Math.round(progress))) : null;

  return (
    <motion.div
      className={cn("group relative", fluid ? "w-full min-w-0" : "w-[7.5rem] shrink-0 sm:w-[9rem] lg:w-[10rem]")}
      whileHover={reduceMotion ? undefined : { y: -3 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Link
        href={`/anime/${anime.slug}`}
        aria-label={anime.title}
        className="block rounded-xl outline-none transition-transform duration-150 ease-out active:scale-[0.97] active:translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div
          className="relative aspect-[2/3] overflow-hidden rounded-xl border bg-muted shadow-surface transition-shadow duration-150 active:shadow-[inset_0_2px_12px_rgba(0,0,0,0.4)]"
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

          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.88)_0%,oklch(0_0_0/0.2)_42%,transparent_64%)]"
          />

          {rank ? (
            <span
              className="absolute left-1.5 top-0 text-[2rem] font-black leading-none tracking-[-0.08em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
              aria-label={`${rank}. sırada`}
            >
              {rank}
            </span>
          ) : null}

          <span className="absolute inset-x-0 bottom-0 px-2 pb-2.5 text-[0.8125rem] font-semibold leading-[1.2] text-white [text-shadow:0_1px_3px_oklch(0_0_0/0.8)]">
            <span className="block max-h-[2.4em] overflow-hidden">{anime.title}</span>
          </span>

          {watched !== null && watched > 0 ? (
            <span
              className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/20"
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
    </motion.div>
  );
}
