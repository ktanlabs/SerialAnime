"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Maximize2, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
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
  /** 0–100 arası izleme ilerlemesi; verilirse afişin altında ince bir çubuk çizilir. */
  progress?: number | null;
}

/** Durum rozeti yalnızca izleyicinin kararını değiştiren iki durumda çizilir. */
const STATUS_ACCENTS: Record<string, { label: string; live: boolean }> = {
  RELEASING: { label: "Yayında", live: true },
  NOT_YET_RELEASED: { label: "Yakında", live: false },
};

/**
 * 2:3 afiş kartı — rafın temel taşı.
 *
 * Katmanlar tek bir okuma sırası kurar: afiş → puan → durum → başlık → künye.
 * Durum rozeti yalnızca "yayında" ve "yakında" için vardır; bitmiş bir yapımda
 * rozet çizmek bilgi değil gürültüdür. Türler masaüstünde hover'da beliren ince
 * şeritte gösterilir; dokunmatikte gizlenir, çünkü orada hover yoktur.
 *
 * Metin alanı iki satıra sabittir: rafın bütün kartları aynı yükseklikte kalır.
 * Hover'da afiş hafifçe büyür ve ortada önizleme kapsülü belirir; dokunmatikte
 * hareket yoktur, başlık ve künye her zaman okunur.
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
  // Ana sayfada kart tıklaması önce alt önizlemeyi açar; sağlayıcı yoksa bağlantı normal çalışır.
  const preview = useAnimePreview();
  const meta = [labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ");
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
  const accent = anime.status ? STATUS_ACCENTS[anime.status] : undefined;
  const genres = (anime.genres ?? [])
    .slice(0, 2)
    .map((genre) => labelOf(GENRE_LABELS, genre) ?? genre)
    .join(" · ");
  const watched = typeof progress === "number" ? Math.min(100, Math.max(0, Math.round(progress))) : null;

  return (
    <motion.div
      className={cn("group relative", fluid ? "w-full min-w-0" : "w-[8rem] shrink-0 sm:w-[9.5rem] lg:w-[10.5rem]")}
      whileHover={reduceMotion ? undefined : { y: -6 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Link
        href={`/anime/${anime.slug}`}
        aria-haspopup={preview ? "dialog" : undefined}
        aria-label={
          preview
            ? `${anime.title} — hızlı önizleme`
            : `${anime.title}${accent ? ` — ${accent.label}` : ""}`
        }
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
        className="block rounded-[1.15rem] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div
          className="poster-frame poster-shine relative aspect-[2/3] overflow-hidden rounded-[1.15rem] bg-muted"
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

          {/* Üst perde: açık afişlerde puan rozetinin okunurluğu. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-[linear-gradient(to_bottom,oklch(0_0_0/0.52)_0%,transparent_100%)]"
          />

          {score ? (
            <span className="absolute left-2 top-2 inline-flex h-7 items-center gap-1 rounded-full bg-black/70 px-2 text-[0.75rem] font-bold tabular-nums text-white ring-1 ring-white/20">
              <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
              <span className="sr-only">Puan</span>
              {score}
            </span>
          ) : null}

          {accent ? (
            <span className="absolute right-2 top-2 inline-flex h-6 items-center gap-1.5 rounded-full bg-black/60 px-2 text-[0.625rem] font-bold text-white ring-1 ring-white/15 backdrop-blur-sm">
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", accent.live ? "dot-pulse bg-success" : "bg-mikan")}
              />
              {accent.label}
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

          {/* Hover'da ortada beliren kapsül: tıklama önce önizlemeyi açar. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <span className="grid size-12 scale-75 place-items-center rounded-full bg-white/95 text-black shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)] transition-transform duration-300 ease-out group-hover:scale-100">
              <Maximize2 className="size-4" aria-hidden="true" />
            </span>
          </span>

          {/* Türler: yalnızca işaretçi olan cihazlarda, afişin altında ince şerit. */}
          {genres ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-2 bg-[linear-gradient(to_top,oklch(0_0_0/0.82)_0%,transparent_100%)] px-2.5 pb-2.5 pt-8 text-[0.625rem] font-semibold leading-tight text-white/85 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:block"
            >
              {genres}
            </span>
          ) : null}

          {watched !== null && watched > 0 ? (
            <span
              className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/25"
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
