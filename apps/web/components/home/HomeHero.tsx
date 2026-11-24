"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Info, Play, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcının adı; vitrinin üst şeridinde selamlama olarak durur. */
  viewerName?: string | null;
}

/** Vitrin perdesi: alt kenar hep koyu kalır, künye ve seçim çubukları okunur. */
const HERO_SCRIM =
  "linear-gradient(to top, #07080c 0%, oklch(0.04 0 0 / 0.92) 18%, oklch(0.04 0 0 / 0.55) 48%, oklch(0 0 0 / 0.32) 100%)";

/**
 * Ana sayfa vitrini — akış servisi açılışı.
 *
 * Mobilde ekranın neredeyse tamamını kaplayan tek bir afiş; künye afişin altına
 * yığılır. Masaüstünde aynı dikey ritim korunur, yalnızca tipografi büyür.
 * Eylemler tek satırdadır: birincil "Oynat" ekranın enini alır, "Ayrıntılar"
 * yanında durur. Altta, vitrin seçimi üç ince çubukla yapılır (dokunma hedefi
 * çubuğun tamamı).
 *
 * Otomatik dönüş 9 sn'dir; fare, dokunma ve odak onu durdurur. Hareket azaltma
 * tercihine saygı duyar.
 */
export function HomeHero({ items, viewerName }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const lineup = items.slice(0, 3);
  const active = items[Math.min(index, lineup.length - 1)] ?? null;

  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const lastSwipeAt = useRef(0);
  const [paused, setPaused] = useState(false);
  const lineupLength = lineup.length;

  useEffect(() => {
    if (paused || lineupLength < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % lineupLength);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [paused, lineupLength]);

  if (!active) {
    /*
     * İlk ziyaret vitrini: katalog boşken boş kart yerine markanın ilk izlenimi.
     * Tek başlık, tek cümle, iki eylem. Tür şeridi hemen altında zaten var.
     */
    return (
      <section
        aria-label="SerialAnime"
        className="reveal relative isolate -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] flex min-h-[32rem] flex-col justify-end overflow-hidden bg-[#07080c] pb-8 sm:-mx-6 sm:min-h-[34rem] sm:pb-12 lg:-mx-8"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 16% 4%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.36) 0%, transparent 58%), radial-gradient(80% 70% at 92% 22%, oklch(0.56 0.19 5 / 0.28) 0%, transparent 64%), linear-gradient(180deg, #07080c 0%, #0b0d12 56%, #08090d 100%)",
          }}
        />
        <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2rem)] sm:px-6 lg:px-8">
          <p className="flex items-center gap-2 text-[0.64rem] font-semibold uppercase tracking-[0.28em] text-white/60">
            <span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-sakura" />
            SerialAnime
          </p>
          <h1 className="display-title mt-2.5 max-w-[15ch] text-[2.5rem] text-white sm:text-[3.6rem] lg:text-[4.2rem]">
            Her bölüm, kaldığın yerden.
          </h1>
          <p className="mt-3 max-w-md text-[0.9rem] leading-relaxed text-white/70 text-pretty sm:text-[1rem]">
            Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut, aynı akşamı toplulukla paylaş.
          </p>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/kayit"
              className="press inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-[0.95rem] font-bold text-black hover:bg-white/85 sm:w-auto"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Ücretsiz başla
            </Link>
            <Link
              href="/anime"
              className="press inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-6 text-[0.95rem] font-semibold text-white backdrop-blur-sm hover:bg-white/20 sm:w-auto"
            >
              <Info className="size-4" aria-hidden="true" />
              Kataloğa göz at
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const meta = [
    labelOf(FORMAT_LABELS, active.format),
    active.seasonYear,
    active.episodes ? `${active.episodes} bölüm` : null,
  ].filter(Boolean);
  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const image = active.bannerUrl ?? active.coverUrl;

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
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return;

    lastSwipeAt.current = Date.now();
    setIndex((current) =>
      dx < 0 ? (current + 1) % lineup.length : (current - 1 + lineup.length) % lineup.length,
    );
  }

  function handleClickCapture(event: ReactMouseEvent<HTMLElement>) {
    if (Date.now() - lastSwipeAt.current > 350) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <section
      aria-label="Öne çıkan anime"
      className="reveal relative isolate -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] min-h-[32rem] touch-pan-y overflow-hidden bg-[#07080c] sm:-mx-6 lg:-mx-8"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
      onPointerLeave={() => {
        swipeStart.current = null;
      }}
      onClickCapture={handleClickCapture}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      {image ? (
        <>
          <Image
            key={active.id}
            src={image}
            alt=""
            fill
            priority={index === 0}
            unoptimized
            draggable={false}
            sizes="100vw"
            className="-z-20 object-cover object-[center_22%] pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{ backgroundImage: HERO_SCRIM }}
          />
        </>
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(110% 90% at 18% 10%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.34), transparent 62%), linear-gradient(180deg, #07080c, var(--background))",
          }}
        />
      )}

      <div className="relative mx-auto flex min-h-[32rem] w-full max-w-6xl flex-col justify-end px-4 pb-7 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+3rem)] sm:min-h-[34rem] sm:px-6 sm:pb-9 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-[0.64rem] font-semibold uppercase tracking-[0.26em] text-white/65">
            <span aria-hidden="true" className="h-3 w-[3px] shrink-0 rounded-full bg-sakura" />
            Öne çıkan
          </p>
          {viewerName ? (
            <p className="min-w-0 truncate text-[0.72rem] font-medium text-white/55">
              Hoş geldin, <span className="font-semibold text-white">{viewerName}</span>
            </p>
          ) : null}
        </div>

        <h1 className="display-title mt-2 max-w-[18ch] text-[2.5rem] leading-[0.94] text-white sm:text-[3.6rem] lg:max-w-[22ch] lg:text-[4.4rem]">
          {active.title}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[0.8rem] font-medium text-white/80 sm:text-[0.88rem]">
          {score ? (
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-white/15 px-1.5 py-0.5 font-bold text-white ring-1 ring-white/15 backdrop-blur-sm">
              <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
              {score}
              <span className="sr-only">puan</span>
            </span>
          ) : null}
          {meta.map((part) => (
            <span key={String(part)} className="inline-flex items-center gap-2">
              <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
              {part}
            </span>
          ))}
          {active.genres.slice(0, 2).map((genre) => (
            <span key={genre} className="inline-flex items-center gap-2">
              <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
              {labelOf(GENRE_LABELS, genre)}
            </span>
          ))}
        </div>

        {active.synopsis ? (
          <p className="mt-2.5 line-clamp-2 max-w-lg text-[0.84rem] leading-relaxed text-white/75 text-pretty sm:line-clamp-3 sm:text-[0.95rem]">
            {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
          </p>
        ) : null}

        <div className="mt-5 grid grid-cols-[1fr_auto] items-center gap-2 sm:flex sm:gap-3">
          <Link
            href={`/anime/${active.slug}/bolum/1`}
            className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-white px-6 text-[0.95rem] font-bold text-black hover:bg-white/85 sm:w-auto sm:px-8"
          >
            <Play className="size-4 fill-current" aria-hidden="true" />
            Oynat
          </Link>
          <Link
            href={`/anime/${active.slug}`}
            className="press inline-flex h-12 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 text-[0.9rem] font-semibold text-white backdrop-blur-sm hover:bg-white/20 sm:w-auto sm:px-5"
          >
            <Info className="size-4" aria-hidden="true" />
            Ayrıntılar
          </Link>
        </div>

        {/* Vitrin seçimi: üç ince çubuk; etkin olan dönüş boyunca dolar. */}
        {lineup.length > 1 ? (
          <div
            className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3"
            role="group"
            aria-label="Vitrini değiştir"
          >
            <ol className="flex flex-1 items-center gap-1.5">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === index;
                return (
                  <li key={chapter.id} className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                      className="press flex h-8 w-full items-center"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative block h-[3px] w-full overflow-hidden rounded-full transition-colors",
                          isActive ? "bg-white/30" : "bg-white/15",
                        )}
                      >
                        {isActive ? (
                          <span
                            key={`${chapter.id}-${index}`}
                            className={cn(
                              "hero-progress block h-full rounded-full bg-white",
                              paused && "[animation-play-state:paused]",
                            )}
                          />
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <span aria-hidden="true" className="shrink-0 text-[0.68rem] font-semibold tabular-nums text-white/55">
              {index + 1}/{lineup.length}
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
