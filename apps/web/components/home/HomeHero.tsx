"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Play } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Yapım kimliği → TMDB logosu. Logo yoksa başlık yazıyla gösterilir. */
  logos?: Record<number, string | null>;
  /** Girişli kullanıcının adı; vitrinde gösterilmez. */
  viewerName?: string | null;
}

/**
 * Ana sayfa vitrini — Unbound'un açılış düzeni.
 *
 * Solda başlık, künye, özet ve iki kabartmalı eylem; sağda afiş kartı.
 * Zemin sayfanın kendisidir: bulanık ışık, siyah perde ve cam panel yok.
 * Kullanıcı noktalardan, kaydırarak ya da klavyeyle vitrini değiştirir.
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
      <section aria-label="SerialAnime" className="pb-8 pt-8 sm:pt-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:items-center lg:gap-12">
          <div className="min-w-0">
            <p className="kicker">Anime günlüğün ve topluluğun</p>
            <h1 className="mt-3 font-secondary text-[1.9rem] font-bold leading-[1.05] tracking-[-0.04em] text-fade sm:text-6xl">
              Her bölüm, kaldığın yerden.
            </h1>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground text-pretty">
              Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Link href="/kayit" className={buttonVariants({ variant: "default", size: "lg" })}>
                <Play className="size-4 fill-current" aria-hidden="true" />
                Ücretsiz başla
              </Link>
              <Link href="/anime" className={buttonVariants({ variant: "secondary", size: "lg" })}>
                Kataloğa göz at
              </Link>
            </div>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-surface border bg-secondary/60 shadow-surface">
            <span className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted-foreground">
              Vitrin için henüz içerik yok. Katalogdan bir yapım seç.
            </span>
          </div>
        </div>
      </section>
    );
  }

  const image = active.bannerUrl ?? active.coverUrl;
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
                    className="relative touch-pan-y pb-3 pt-5 sm:pb-8 sm:pt-12"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:items-center lg:gap-12">
        <div className="order-2 flex min-w-0 flex-col lg:order-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="min-w-0"
            >
              <p className="kicker">
                Vitrin
                <span aria-hidden="true" className="text-muted-foreground/60">
                  {String(safeIndex + 1).padStart(2, "0")} / {String(lineup.length).padStart(2, "0")}
                </span>
              </p>

              <h1 className="mt-2.5 font-secondary text-[1.9rem] font-bold leading-[1.05] tracking-[-0.04em] text-fade sm:mt-3 sm:text-5xl lg:text-[3.5rem]">
                {active.title}
              </h1>

              {meta.length > 0 ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-muted-foreground">
                  {meta.map((part, partIndex) => (
                    <span key={part} className="inline-flex items-center gap-2">
                      {partIndex > 0 ? (
                        <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      ) : null}
                      {part}
                    </span>
                  ))}
                  {score ? (
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      <span className="tabular-nums text-foreground">{score}</span>
                      <span aria-hidden="true">/ 10</span>
                    </span>
                  ) : null}
                </p>
              ) : null}

              {cleanSynopsis ? (
                <p className="mt-3 line-clamp-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty sm:text-base">
                  {cleanSynopsis}
                </p>
              ) : null}

              <div className="mt-5 grid grid-cols-2 items-stretch gap-2 sm:mt-6 sm:flex sm:flex-wrap">
                <Link
                  href={`/anime/${active.slug}/bolum/1`}
                  className={buttonVariants({ variant: "default", size: "lg" })}
                >
                  <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                  İzle
                </Link>
                <Link
                  href={`/anime/${active.slug}`}
                  className={buttonVariants({ variant: "secondary", size: "lg" })}
                >
                  Detaylar
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>

          {lineup.length > 1 ? (
            <div className="mt-4 flex items-center gap-1 sm:mt-6" role="group" aria-label="Vitrin seçimi">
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
                        "block h-1 rounded-full transition-[width,background-color] duration-300",
                        isActive
                          ? "w-8 bg-foreground"
                          : "w-3 bg-border group-hover:bg-muted-foreground/60",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <Link
          href={`/anime/${active.slug}`}
          aria-label={`${active.title} sayfasını aç`}
          className="group order-1 block overflow-hidden rounded-surface border bg-card shadow-surface lg:order-2"
        >
          <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3]">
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
                    sizes="(min-width: 1024px) 640px, 100vw"
                    className="object-cover object-[center_24%] transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.45)_0%,transparent_46%)]"
            />

            <span
              aria-hidden="true"
              className="absolute bottom-3 left-3 inline-flex h-9 items-center gap-2 rounded-control bg-background/90 px-3 text-xs font-semibold text-foreground backdrop-blur"
            >
              <Play className="size-3.5 fill-current" />
              {safeIndex === 0 ? "Hemen izle" : "Bu haftanın vitrini"}
            </span>

            {logos?.[active.id] ? (
              // eslint-disable-next-line @next/next/no-img-element -- TMDB logosu saydam PNG; boyutu sınıf belirler
              <img
                src={logos[active.id] as string}
                alt=""
                className="absolute right-3 top-3 max-h-8 w-auto max-w-[45%] object-contain drop-shadow-md"
              />
            ) : null}
          </div>
        </Link>
      </div>

      <Link
        href={`/anime/${active.slug}`}
        className="press mt-4 hidden min-h-11 items-center justify-between gap-3 rounded-surface border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-surface transition-colors hover:bg-accent sm:mt-5 sm:flex sm:px-5"
      >
        <span className="min-w-0 truncate">
          <span className="text-muted-foreground">Öne çıkan: </span>
          {active.title}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground">
          Tüm detaylar
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </section>
  );
}
