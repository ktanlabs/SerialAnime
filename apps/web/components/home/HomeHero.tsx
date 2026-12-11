"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play } from "lucide-react";
import { GENRE_LABELS } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 5). */
  items: SpotlightData[];
  /** Girişli kullanıcının adı; vitrinde gösterilmez. */
  viewerName?: string | null;
}

/**
 * Ana sayfa vitrini — fotoğraftaki tam genişlik afiş düzeni.
 *
 * Görsel ekranın kenarına kadar akar; etiket, başlık, kısa özet ve tür satırı
 * görselin üstüne biner. Alt noktalar slaytı değiştirir; dokunarak kaydırmak
 * da çalışır. Eylemler görselin içinde değil, başlığın altında tek satırdadır.
 */
export function HomeHero({ items }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  const lineup = items.slice(0, 5);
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
      <section aria-label="SerialAnime" className="pb-4 pt-3 sm:pt-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:items-center lg:gap-8">
          <div className="min-w-0">
            <p className="kicker">Anime günlüğün ve topluluğun</p>
            <h1 className="mt-2 font-secondary text-[1.6rem] font-bold leading-[1.05] tracking-[-0.04em] text-fade sm:text-4xl">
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
  const genres = active.genres
    .slice(0, 4)
    .map((genre) => GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre);
  const synopsis = active.synopsisTr ?? active.synopsis;
  const cleanSynopsis = synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;
  const eyebrow = active.seasonYear
    ? `${active.seasonYear} sezonu`
    : "Haftanın vitrini";

  return (
    <section
      aria-label="Öne çıkan anime"
      className="relative -mx-(--page-gutter) touch-pan-y overflow-hidden bg-card sm:mx-0 sm:rounded-surface sm:border"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
    >
      <div className="relative h-[21rem] w-full sm:h-[22rem] lg:h-[24rem]">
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
                sizes="(min-width: 1024px) 1200px, 100vw"
                className="object-cover object-[center_22%]"
              />
            ) : null}
          </motion.div>
        </AnimatePresence>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,oklch(0.12_0.01_286/0.96)_0%,oklch(0.12_0.01_286/0.62)_38%,oklch(0_0_0/0.06)_72%)]"
        />

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4 pb-11 sm:p-6 sm:pb-12">
          <span className="inline-flex h-7 w-fit items-center rounded-full bg-background/25 px-3 text-[0.7rem] font-semibold text-white ring-1 ring-white/25 backdrop-blur">
            {eyebrow}
          </span>

          <h1 className="font-secondary text-[1.75rem] font-bold leading-[1.05] tracking-[-0.04em] text-white text-balance sm:text-[2.1rem]">
            <Link href={`/anime/${active.slug}`} className="outline-none focus-visible:underline">
              {active.title}
            </Link>
          </h1>

          {cleanSynopsis ? (
            <p className="line-clamp-2 max-w-[46ch] text-[0.875rem] leading-relaxed text-white/85 text-pretty sm:text-base">
              {cleanSynopsis}
            </p>
          ) : null}

          {genres.length > 0 ? (
            <p className="line-clamp-1 text-[0.8125rem] font-semibold text-white/80 sm:text-sm">
              {genres.join(" • ")}
            </p>
          ) : null}

        </div>

        {lineup.length > 1 ? (
          <div
            className="absolute inset-x-4 bottom-4 flex items-center gap-1 sm:inset-x-6"
            role="group"
            aria-label="Vitrin seçimi"
          >
            {lineup.map((chapter, chapterIndex) => {
              const isActive = chapterIndex === safeIndex;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setIndex(chapterIndex)}
                  aria-pressed={isActive}
                  aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                  className="group flex h-6 items-center px-1"
                >
                  <span
                    className={cn(
                      "block h-1 rounded-full transition-[width,background-color] duration-300",
                      isActive ? "w-7 bg-primary" : "w-3 bg-white/40 group-hover:bg-white/70",
                    )}
                  />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
