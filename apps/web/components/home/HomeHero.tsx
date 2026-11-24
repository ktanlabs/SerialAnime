"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, Plus, Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcının adı; vitrinin üst şeridinde selamlama olarak durur. */
  viewerName?: string | null;
}

/** Otomatik geçiş süresi; ilerleme çubuğuyla aynı (globals.css → hero-progress). */
const SLIDE_MS = 9000;

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Ana sayfa vitrini — "program" düzeni.
 *
 * Metin hiçbir zaman görselin üstüne binmez: solda künye, sağda çerçeveli afiş
 * durur. Böylece kontrast görselin parlaklığından bağımsızdır ve degrade perde
 * gerekmez. Slayt geçişi çapraz geçiş + sıralı metin; otomatik dönüş 9 sn ve
 * kullanıcı durdurabilir (WCAG 2.2.2). Fare, odak, dokunma ve klavye desteklidir.
 */
export function HomeHero({ items, viewerName }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const reduceMotion = useReducedMotion();

  const lineup = items.slice(0, 3);
  const lineupLength = lineup.length;
  const safeIndex = lineupLength > 0 ? Math.min(index, lineupLength - 1) : 0;
  const active = lineup[safeIndex] ?? null;
  const paused = pausedByUser || interacting;

  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const go = useCallback(
    (direction: 1 | -1) => {
      if (lineupLength < 2) return;
      setIndex((current) => (current + direction + lineupLength) % lineupLength);
    },
    [lineupLength],
  );

  useEffect(() => {
    if (paused || reduceMotion || lineupLength < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % lineupLength);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion, lineupLength]);

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeStart.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.pointerId !== event.pointerId || lineupLength < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    go(dx < 0 ? 1 : -1);
  }

  if (!active) {
    /* İlk ziyaret vitrini: katalog boşken boş kart yerine markanın ilk izlenimi. */
    return (
      <section
        aria-label="SerialAnime"
        className="relative -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] sm:-mx-6 lg:-mx-8"
      >
        <div className="mx-auto flex w-full max-w-[84rem] flex-col px-4 pb-10 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2.5rem)] sm:px-6 sm:pb-14 lg:px-8">
          <p className="kicker">SerialAnime</p>
          <h1 className="display-title mt-4 max-w-[13ch] text-[clamp(2.5rem,9vw,4.4rem)]">
            Her bölüm,
            <br />
            kaldığın yerden.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[1rem] leading-relaxed text-muted-foreground">
            Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut, aynı akşamı toplulukla paylaş.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link href="/kayit" className="cta-primary">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Ücretsiz başla
            </Link>
            <Link href="/anime" className="cta-secondary">
              Kataloğa göz at
              <ChevronRight className="size-4" aria-hidden="true" />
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
      aria-roledescription="vitrin"
      className="relative -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] touch-pan-y overflow-hidden sm:-mx-6 lg:-mx-8"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
      onPointerLeave={() => {
        swipeStart.current = null;
      }}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
      }}
    >
      <div className="mx-auto w-full max-w-[84rem] px-4 pb-7 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+1.25rem)] sm:px-6 sm:pb-10 sm:pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2rem)] lg:px-8 lg:pb-12">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:gap-12">
          {/* Afiş: mobilde üstte, masaüstünde sağda. Metin daima ayrı yüzeyde. */}
          <div className="order-1 lg:order-2">
            <div className="relative overflow-hidden rounded-[1.75rem] bg-card shadow-[0_28px_60px_-36px_oklch(0_0_0_/_0.95)] ring-1 ring-foreground/12">
              <div className="relative aspect-[16/10] bg-[#0b0b12] sm:aspect-[16/9] lg:aspect-[4/3]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={active.id}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: reduceMotion ? 1 : 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ opacity: { duration: 0.55 }, scale: { duration: reduceMotion ? 0 : 5.5, ease: "linear" } }}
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
                        className="pointer-events-none object-cover object-[center_24%]"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 grid place-items-center bg-[#0b0b12] text-[0.65rem] font-bold uppercase tracking-[0.3em] text-white/45"
                      >
                        {labelOf(FORMAT_LABELS, active.format) ?? "Anime"}
                      </span>
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Konum plakası: görselin üstünde tek, düz renkli etiket. */}
                <span className="absolute left-3 top-3 inline-flex h-7 items-center rounded-full bg-black/75 px-2.5 text-[0.75rem] font-bold tabular-nums text-white">
                  <span className="sr-only">Vitrin </span>
                  {String(safeIndex + 1).padStart(2, "0")} / {String(lineupLength).padStart(2, "0")}
                </span>
              </div>
            </div>
          </div>

          <div className="order-2 min-w-0 lg:order-1">
            <div className="flex items-center justify-between gap-3">
              <p className="kicker shrink-0">Bugünün vitrini</p>
              <div className="flex min-w-0 items-center gap-2">
                {viewerName ? (
                  <p className="min-w-0 truncate text-[0.8125rem] text-muted-foreground">
                    Hoş geldin, <span className="font-semibold text-foreground">{viewerName}</span>
                  </p>
                ) : null}
                {lineupLength > 1 ? (
                  <button
                    type="button"
                    onClick={() => setPausedByUser((current) => !current)}
                    aria-label={pausedByUser ? "Vitrini sürdür" : "Vitrini duraklat"}
                    aria-pressed={pausedByUser}
                    className="icon-button size-10 shrink-0"
                  >
                    {pausedByUser ? (
                      <Play className="size-4 fill-current" aria-hidden="true" />
                    ) : (
                      <Pause className="size-4" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0 : 0.3, ease: EASE }}
              >
                <h1 className="display-title mt-3 max-w-[19ch] text-[clamp(2.1rem,7.8vw,3.9rem)]">
                  {active.title}
                </h1>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.875rem] text-muted-foreground">
                  {meta.map((part, partIndex) => (
                    <span key={part} className="inline-flex items-center gap-3">
                      {partIndex === 0 ? null : <span className="size-0.5 rounded-full bg-current" aria-hidden="true" />}
                      {part}
                    </span>
                  ))}
                  {score ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                      <span className="sr-only">AniList puanı: </span>
                      {score}
                    </span>
                  ) : null}
                </div>

                {active.synopsis ? (
                  <p className="mt-3 line-clamp-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-foreground/75 text-pretty">
                    {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
                  </p>
                ) : null}

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <Link href={`/anime/${active.slug}/bolum/1`} className="cta-primary">
                    <Play className="size-4 fill-current" aria-hidden="true" />
                    Oynat
                  </Link>
                  <Link href={`/anime/${active.slug}`} className="cta-secondary">
                    Ayrıntılar
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/anime/${active.slug}#liste`}
                    aria-label={`${active.title} için listeye ekle`}
                    className="icon-button"
                  >
                    <Plus className="size-5" aria-hidden="true" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>

            {lineupLength > 1 ? (
              <div className="mt-7 flex items-stretch gap-1.5 border-t border-foreground/10 pt-3">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Önceki vitrin"
                  className="icon-button size-11 shrink-0"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <ol className="flex min-w-0 flex-1 gap-1.5" aria-label="Vitrin seçimi">
                  {lineup.map((chapter, chapterIndex) => {
                    const isActive = chapterIndex === safeIndex;
                    return (
                      <li key={chapter.id} className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setIndex(chapterIndex)}
                          aria-pressed={isActive}
                          aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                          className="group flex w-full flex-col justify-center gap-2 py-1.5 text-left"
                        >
                          <span className="flex min-w-0 items-baseline gap-1.5">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "text-[0.7rem] font-bold tabular-nums",
                                isActive ? "text-primary" : "text-muted-foreground",
                              )}
                            >
                              {String(chapterIndex + 1).padStart(2, "0")}
                            </span>
                            <span
                              className={cn(
                                "min-w-0 truncate text-[0.75rem] font-semibold transition-colors",
                                isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                              )}
                            >
                              {chapter.title}
                            </span>
                          </span>
                          <span className="relative block h-0.5 w-full overflow-hidden rounded-full bg-foreground/15">
                            {isActive ? (
                              <span
                                key={`${chapter.id}-${index}`}
                                className={cn("hero-progress block h-full rounded-full bg-primary", paused && "[animation-play-state:paused]")}
                              />
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Sonraki vitrin"
                  className="icon-button size-11 shrink-0"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
