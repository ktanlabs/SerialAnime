"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import {
  formatHeroMeta,
  formatScoreOutOfTen,
  nextSlideIndex,
  stripHtmlSynopsis,
} from "@/lib/catalog/discover";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  items: SpotlightData[];
  viewerName?: string | null;
}

const AUTO_ADVANCE_MS = 7_000;

export function HomeHero({ items }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Set<number>>(() => new Set());
  const reduceMotion = useReducedMotion();

  const lineup = items.slice(0, 6);
  const lineupLength = lineup.length;
  const safeIndex = lineupLength > 0 ? Math.min(index, lineupLength - 1) : 0;
  const active = lineup[safeIndex] ?? null;
  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  useEffect(() => {
    if (lineupLength < 2 || paused || reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => nextSlideIndex(current, 1, lineupLength));
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [lineupLength, paused, reduceMotion]);

  function step(delta: number) {
    setIndex((current) => nextSlideIndex(current, delta, lineupLength));
  }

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
    step(dx < 0 ? 1 : -1);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (lineupLength < 2) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  }

  if (!active) {
    return (
      <section
        aria-label="SerialAnime"
        className="relative flex min-h-[28rem] items-end overflow-hidden bg-gradient-to-br from-primary/20 via-background to-background pb-12 pt-28 sm:min-h-[34rem]"
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">SerialAnime</p>
          <h1 className="mt-2 max-w-[18ch] text-3xl font-extrabold leading-[1.06] tracking-[-0.04em] text-balance sm:text-5xl">
            Her bölüm, kaldığın yerden.
          </h1>
          <p className="mt-3 max-w-[48ch] text-sm leading-relaxed text-muted-foreground sm:text-base">
            Sezonun öne çıkanlarını keşfet, listelerini oluştur ve bölümlerini tek yerde takip et.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/anime"
              className="inline-flex h-11 items-center gap-2 rounded-control bg-white px-6 text-sm font-bold text-black transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Keşfetmeye başla
            </Link>
            <Link
              href="/kayit"
              className="inline-flex h-11 items-center gap-2 rounded-control border border-white/20 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
            >
              Ücretsiz katıl
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const image = active.bannerUrl ?? active.coverUrl;
  const imageBroken = brokenIds.has(active.id);
  const genres = active.genres
    .slice(0, 3)
    .map((genre) => GENRE_LABELS[genre as keyof typeof GENRE_LABELS] ?? genre);
  const synopsis = stripHtmlSynopsis(active.synopsisTr ?? active.synopsis, 190);
  const metaParts = formatHeroMeta({
    year: active.seasonYear,
    formatLabel: labelOf(FORMAT_LABELS, active.format),
    episodes: active.episodes,
  });
  const score = formatScoreOutOfTen(active.averageScore);

  return (
    <section
      aria-label="Öne çıkan anime"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
      className="group relative w-full touch-pan-y overflow-hidden bg-background outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="relative h-[68dvh] min-h-[26rem] max-h-[44rem] w-full sm:h-[74dvh] lg:h-[78dvh]">
        <AnimatePresence initial={false}>
          <motion.div
            key={active.id}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: reduceMotion ? 1 : 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.48, ease: [0.22, 1, 0.36, 1] }}
          >
            {image && !imageBroken ? (
              <Image
                src={image}
                alt=""
                fill
                priority={safeIndex === 0}
                unoptimized
                referrerPolicy="no-referrer"
                draggable={false}
                sizes="100vw"
                onError={() => {
                  setBrokenIds((prev) => {
                    if (prev.has(active.id)) return prev;
                    const next = new Set(prev);
                    next.add(active.id);
                    return next;
                  });
                }}
                className="object-cover object-[center_20%]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundImage: active.coverColor
                    ? `radial-gradient(80% 80% at 70% 25%, ${active.coverColor}, transparent 70%), linear-gradient(135deg, oklch(0.18 0.03 265), var(--background))`
                    : "linear-gradient(135deg, color-mix(in oklab, var(--primary) 26%, var(--background)), var(--background))",
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>

        <span aria-hidden="true" className="cinema-scrim-hero pointer-events-none absolute inset-0" />

        {lineupLength > 1 ? (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Önceki vitrin"
              className="absolute left-3 top-1/2 z-20 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white/90 opacity-0 backdrop-blur-sm transition-[opacity,background-color,transform] duration-200 hover:bg-black/70 focus-visible:opacity-100 group-hover:opacity-100 lg:grid"
            >
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Sonraki vitrin"
              className="absolute right-3 top-1/2 z-20 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white/90 opacity-0 backdrop-blur-sm transition-[opacity,background-color,transform] duration-200 hover:bg-black/70 focus-visible:opacity-100 group-hover:opacity-100 lg:grid"
            >
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
          </>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 z-10 mx-auto max-w-[1440px] px-4 pb-12 sm:px-6 sm:pb-16 lg:px-10 lg:pb-20">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-white/85 sm:text-[0.8125rem]">
              <span className="uppercase tracking-[0.14em] text-primary">Öne çıkan</span>
              {score ? (
                <span className="inline-flex items-center gap-1 tabular-nums text-white">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {score}
                </span>
              ) : null}
              {metaParts.map((part) => (
                <span key={part} className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="size-1 rounded-full bg-white/40" />
                  {part}
                </span>
              ))}
            </div>

            <h1 className="mt-2.5 text-[1.95rem] font-extrabold leading-[1.03] tracking-[-0.04em] text-white text-balance [text-shadow:0_4px_24px_rgba(0,0,0,0.45)] sm:text-5xl lg:text-[3.5rem]">
              {active.title}
            </h1>

            {synopsis ? (
              <p className="mt-3 line-clamp-2 max-w-[54ch] text-sm leading-relaxed text-white/85 sm:line-clamp-3 sm:text-[0.95rem]">
                {synopsis}
              </p>
            ) : null}

            {genres.length > 0 ? (
              <p className="mt-2.5 text-xs font-medium text-white/70 sm:text-[0.8125rem]">
                {genres.join(" · ")}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Link
                href={`/anime/${active.slug}/bolum/1`}
                className="inline-flex h-11 items-center gap-2 rounded-control bg-white px-5 text-sm font-bold text-black shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-white/90 active:scale-[0.98] sm:h-12 sm:px-7 sm:text-[0.95rem]"
              >
                <Play className="size-4 fill-current sm:size-[1.1rem]" aria-hidden="true" />
                Hemen izle
              </Link>
              <Link
                href={`/anime/${active.slug}`}
                className="inline-flex h-11 items-center gap-2 rounded-control bg-white/18 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors duration-150 hover:bg-white/28 active:scale-[0.98] sm:h-12 sm:px-6 sm:text-[0.95rem]"
              >
                <Info className="size-4 sm:size-[1.1rem]" aria-hidden="true" />
                Detaylar
              </Link>
            </div>
          </div>
        </div>

        {lineupLength > 1 ? (
          <div
            className="absolute inset-x-0 bottom-4 z-10 mx-auto flex max-w-[1440px] items-center gap-1.5 px-4 sm:bottom-6 sm:px-6 lg:px-10"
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
                  className="group flex h-6 items-center"
                >
                  <span
                    className={cn(
                      "relative block h-1 overflow-hidden rounded-full transition-[width,background-color] duration-300",
                      isActive ? "w-10 bg-white/30" : "w-3 bg-white/35 group-hover:bg-white/65",
                    )}
                  >
                    {isActive ? (
                      <span
                        key={`${chapter.id}-${safeIndex}`}
                        aria-hidden="true"
                        className={cn(
                          "hero-progress-bar absolute inset-0 rounded-full bg-white",
                          paused && "hero-progress-paused",
                        )}
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
