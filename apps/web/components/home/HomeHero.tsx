"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Yapım kimliği → TMDB logosu. Logo yoksa başlık yazıyla gösterilir. */
  logos?: Record<number, string | null>;
  /** Girişli kullanıcının adı; vitrinde gösterilmez. */
  viewerName?: string | null;
}

/** Yapım adı: önce logo, yoksa kelime markası. */
function TitleLockup({
  title,
  logoUrl,
  className,
}: {
  title: string;
  logoUrl?: string | null;
  className?: string;
}) {
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {logoUrl ? (
        <span className={cn("flex justify-center", className)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- TMDB logosu saydam PNG; boyutu sınıf belirler */}
          <img src={logoUrl} alt="" className="screen-logo" />
        </span>
      ) : (
        <p
          aria-hidden="true"
          className={cn("wordmark text-center text-[clamp(1.1rem,5.2vw,1.55rem)]", className)}
        >
          {title}
        </p>
      )}
    </>
  );
}

/**
 * Ana sayfa vitrini — yayın uygulaması açılış ekranı.
 *
 * Sıra sabit: ekranın ışığı (aynı afiş, bulanık) → yuvarlak afiş kartı →
 * yapımın logosu → tek satır künye → beyaz oynat kapsülü + cam kapsüller →
 * puan satırı → cam bilgi kartı. Otomatik dönüş yoktur; kullanıcı noktalardan,
 * kaydırarak ya da klavyeyle seçer.
 */
export function HomeHero({ items, logos }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  const lineup = items.slice(0, 3);
  const safeIndex = lineup.length > 0 ? Math.min(index, lineup.length - 1) : 0;
  const active = lineup[safeIndex] ?? null;
  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeStart.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.pointerId !== event.pointerId || lineup.length < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    setIndex((current) => (current + (dx < 0 ? 1 : -1) + lineup.length) % lineup.length);
  }

  if (!active) {
    return (
      <section
        aria-label="SerialAnime"
        className="relative -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] sm:-mx-6 lg:-mx-8"
      >
        <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2rem)] sm:px-6 lg:px-8">
          <p className="kicker normal-case">SerialAnime</p>
          <h1 className="display-title mt-3 max-w-[16ch] text-[clamp(1.5rem,6vw,2.4rem)]">Her bölüm, kaldığın yerden.</h1>
          <p className="mt-2.5 max-w-[46ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
            Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Link href="/kayit" className="btn-play">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Ücretsiz başla
            </Link>
            <Link href="/anime" className="btn-glass">
              Katalog
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const image = active.bannerUrl ?? active.coverUrl;
  const logoUrl = logos?.[active.id] ?? null;
  const meta = [
    active.genres
      .slice(0, 2)
      .map((genre) => GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre)
      .join(" · "),
    active.seasonYear ? String(active.seasonYear) : null,
    active.episodes ? `${active.episodes} bölüm` : labelOf(FORMAT_LABELS, active.format),
  ].filter((part): part is string => Boolean(part));

  const score = active.averageScore ? (active.averageScore / 10).toFixed(1) : null;
  const synopsis = active.synopsisTr ?? active.synopsis;
  const cleanSynopsis = synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;

  return (
    <section
      aria-label="Öne çıkan anime"
      className="relative -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] touch-pan-y sm:-mx-6 lg:-mx-8"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
    >
      {/* Ekranın ışığı: aynı afiş, bulanık ve karartılmış. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] overflow-hidden">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className="screen-ambient object-cover object-[center_20%]"
          />
        ) : null}
        <span className="absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0.09_0.01_300/0.5)_0%,oklch(0.09_0.01_300/0.84)_34%,oklch(0.09_0.01_300/0.96)_56%,var(--background)_88%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-3xl px-4 pb-6 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.5rem)] sm:px-6 sm:pb-8 lg:px-8">
        {/* 1. Afiş kartı — ekranın odak noktası. */}
        <Link
          href={`/anime/${active.slug}`}
          aria-label={`${active.title} sayfasını aç`}
          className="group block overflow-hidden rounded-[1.5rem] bg-[#0b0b12] ring-1 ring-white/12 shadow-[0_28px_70px_-40px_oklch(0_0_0_/_0.95)]"
        >
          <div className="relative aspect-[16/10] sm:aspect-[16/9]">
            <AnimatePresence initial={false}>
              <motion.div
                key={active.id}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.35 }}
              >
                {image ? (
                  <Image
                    src={image}
                    alt=""
                    fill
                    priority={safeIndex === 0}
                    unoptimized
                    draggable={false}
                    sizes="(min-width: 768px) 768px, 100vw"
                    className="object-cover object-[center_26%] transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.45)_0%,transparent_52%)]"
            />

            <span className="absolute left-3 top-3 inline-flex h-6 items-center rounded-full bg-black/55 px-2 text-[0.625rem] font-semibold tabular-nums text-white backdrop-blur-sm">
              <span className="sr-only">Vitrin </span>
              {String(safeIndex + 1).padStart(2, "0")} / {String(lineup.length).padStart(2, "0")}
            </span>

            <span
              aria-hidden="true"
              className="absolute right-3 top-3 grid size-10 place-items-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition-colors group-hover:bg-black/65"
            >
              <Play className="size-[0.9rem] translate-x-px fill-current" />
            </span>
          </div>
        </Link>

        <div className="mt-4 text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
            >
              <TitleLockup title={active.title} logoUrl={logoUrl} />

              {meta.length > 0 ? (
                <p className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[0.75rem] font-medium text-foreground/65">
                  {meta.map((part, partIndex) => (
                    <span key={part} className="inline-flex items-center gap-1.5">
                      {partIndex > 0 ? (
                        <span aria-hidden="true" className="size-[3px] rounded-full bg-foreground/35" />
                      ) : null}
                      {part}
                    </span>
                  ))}
                </p>
              ) : null}

              <div className="mt-3.5 flex items-stretch justify-center gap-2">
                <Link href={`/anime/${active.slug}/bolum/1`} className="btn-play min-w-[7.5rem] flex-1">
                  <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                  Oynat
                </Link>
                <Link href={`/anime/${active.slug}`} className="btn-glass min-w-[7.5rem] flex-1">
                  Detaylar
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* 2. Puan satırı: kaynak etiketi + değer, ekranın ortasında. */}
          {score ? (
            <div className="mt-3 flex items-center justify-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="score-source bg-imdb">AniList</span>
                <span className="text-[0.8125rem] font-bold tabular-nums">{score}</span>
                <span className="text-[0.6875rem] font-medium text-foreground/50">/ 10</span>
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-foreground/15" />
              <span className="inline-flex items-center gap-1 text-[0.6875rem] font-medium text-foreground/55">
                <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                {meta[meta.length - 1]}
              </span>
            </div>
          ) : null}

          {lineup.length > 1 ? (
            <div className="mt-2.5 flex items-center justify-center gap-1" role="group" aria-label="Vitrin seçimi">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === safeIndex;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => setIndex(chapterIndex)}
                    aria-pressed={isActive}
                    aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                    className="group flex h-11 items-center px-1"
                  >
                    <span
                      className={cn(
                        "block h-1 rounded-full transition-all duration-300",
                        isActive ? "w-6 bg-foreground" : "w-2.5 bg-foreground/25 group-hover:bg-foreground/45",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 3. Cam bilgi kartı: özet, afişin ışığını taşır. */}
        {cleanSynopsis ? (
          <div className="glass-card mt-2 p-4">
            <p className="line-clamp-3 text-[0.8125rem] leading-[1.6] text-foreground/80 text-pretty">
              {cleanSynopsis}
            </p>
            <Link
              href={`/anime/${active.slug}`}
              className="mt-3 flex min-h-11 items-center justify-between border-t border-foreground/10 pt-2 text-[0.75rem] font-semibold text-foreground"
            >
              Tüm detaylar
              <span aria-hidden="true" className="text-foreground/50">
                ↗
              </span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
