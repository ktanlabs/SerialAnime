"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play, Plus, Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcının adı; minimal vitrinde gösterilmez. */
  viewerName?: string | null;
}

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Ana sayfa vitrini — tek ekran, üç kayıt.
 *
 * Minimal düzen: solda başlık, tek satır künye ve iki eylem; sağda afiş. Başlık
 * iki satırda kırpılır (`line-clamp-2`), böylece uzun isimler mobilde vitrinin
 * yüksekliğini değiştirmez. Otomatik dönüş yoktur: kullanıcı alt şeritten,
 * kaydırarak ya da klavyeyle seçer; hiçbir şey kendi kendine hareket etmez.
 */
export function HomeHero({ items }: HeroSpotlightProps) {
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
        <div className="mx-auto w-full max-w-[84rem] px-4 pb-8 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2rem)] sm:px-6 lg:px-8">
          <p className="kicker">SerialAnime</p>
          <h1 className="display-title mt-3 max-w-[14ch] text-[clamp(2rem,8vw,3.6rem)]">Her bölüm, kaldığın yerden.</h1>
          <p className="mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut.
          </p>
          <div className="mt-5 flex items-center gap-2">
            <Link href="/kayit" className="cta-primary">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Ücretsiz başla
            </Link>
            <Link href="/anime" className="cta-secondary">
              Katalog
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const image = active.bannerUrl ?? active.coverUrl;
  const meta = [
    labelOf(FORMAT_LABELS, active.format),
    active.seasonYear ? String(active.seasonYear) : null,
    active.episodes ? `${active.episodes} bölüm` : null,
    active.durationMin ? `${active.durationMin} dk` : null,
  ].filter((part): part is string => Boolean(part));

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
      <div className="mx-auto w-full max-w-[84rem] px-4 pb-5 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.75rem)] sm:px-6 sm:pb-7 sm:pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+1.5rem)] lg:px-8">
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-10">
          {/* Afiş: kendi başına bağlantı, metnin üstüne binmez. */}
          <Link
            href={`/anime/${active.slug}`}
            aria-label={`${active.title} sayfasını aç`}
            className="group order-1 block overflow-hidden rounded-2xl bg-[#0b0b12] ring-1 ring-foreground/10 lg:order-2"
          >
            <div className="relative aspect-[16/9] lg:aspect-[4/3]">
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
                      sizes="(min-width: 1024px) 620px, 100vw"
                      className="object-cover object-[center_24%] transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  ) : null}
                </motion.div>
              </AnimatePresence>
              <span className="absolute left-2.5 top-2.5 inline-flex h-6 items-center rounded-full bg-black/70 px-2 text-[0.6875rem] font-semibold tabular-nums text-white">
                <span className="sr-only">Vitrin </span>
                {String(safeIndex + 1).padStart(2, "0")} / {String(lineup.length).padStart(2, "0")}
              </span>
            </div>
          </Link>

          <div className="order-2 min-w-0 lg:order-1">
            <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <span aria-hidden="true" className="h-px w-4 bg-primary" />
              Vitrin
            </p>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.25, ease: EASE }}
              >
                <h1 className="mt-2 line-clamp-2 min-h-[2.06em] text-[clamp(1.7rem,6.8vw,3rem)] font-black leading-[1.03] tracking-[-0.04em]">
                  {active.title}
                </h1>

                <p className="mt-1.5 flex items-center gap-1.5 truncate text-[0.8125rem] text-muted-foreground">
                  {score ? (
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-foreground">
                      <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                      <span className="sr-only">AniList puanı: </span>
                      {score}
                    </span>
                  ) : null}
                  {meta.length > 0 ? (
                    <span className="truncate">
                      {score ? <span aria-hidden="true"> · </span> : null}
                      {meta.join(" · ")}
                    </span>
                  ) : null}
                </p>

                {active.synopsis ? (
                  <p className="mt-2 hidden line-clamp-2 max-w-[54ch] text-[0.875rem] leading-relaxed text-foreground/70 sm:block">
                    {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
                  </p>
                ) : null}

                <div className="mt-4 flex items-center gap-2">
                  <Link href={`/anime/${active.slug}/bolum/1`} className="cta-primary">
                    <Play className="size-3.5 fill-current" aria-hidden="true" />
                    Oynat
                  </Link>
                  <Link
                    href={`/anime/${active.slug}#liste`}
                    aria-label={`${active.title} için listeye ekle`}
                    className="icon-button"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>

            {lineup.length > 1 ? (
              <div className="mt-3 flex items-center gap-1" role="group" aria-label="Vitrin seçimi">
                {lineup.map((chapter, chapterIndex) => {
                  const isActive = chapterIndex === safeIndex;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                      className="group flex h-11 items-center pr-1"
                    >
                      <span
                        className={cn(
                          "block h-1 rounded-full transition-all duration-300",
                          isActive ? "w-7 bg-primary" : "w-3.5 bg-foreground/20 group-hover:bg-foreground/40",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
