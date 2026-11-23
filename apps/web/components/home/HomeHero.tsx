"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronRight, Info, Play, Plus, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { SpotlightData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

/** İlk ziyaret vitrinindeki tür kısayolları: en çok aranan türler. */
const FIRST_VISIT_GENRES = ["Action", "Romance", "Fantasy", "Comedy", "Sci-Fi", "Slice of Life"] as const;

interface HeroSpotlightProps {
  /** Trend sırasına göre vitrin kayıtları (en fazla 3). */
  items: SpotlightData[];
  /** Girişli kullanıcının adı; vitrinin sağ üstünde selamlama olarak durur. */
  viewerName?: string | null;
}

/**
 * Ana sayfa vitrini — tam ekran billboard.
 *
 * Yayın platformu kuralı: sayfa açıldığında kullanıcı bir afişe bakar, bir menüye
 * değil. Afiş ekranın tamamını kaplar; üstüne üç katmanlı perde iner (altta sayfa
 * zemini, solda metin perdesi, üstte sabit çubuk için karartma). Künye afişin
 * sol altına yaslanır: etiket, dev başlık, puan/yaş/tür satırı, iki satır özet ve
 * beyaz "Oynat" düğmesi — Netflix/Prime'ın imzası.
 *
 * Otomatik dönen slayt yok; kullanıcı parmakla kaydırarak, noktalara dokunarak ya
 * da masaüstündeki "sıradaki" listesinden seçer.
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
     * İlk ziyaret vitrini: veri gelmediğinde boş kart yerine markanın ilk izlenimi.
     * Başlık, iki eylem ve elle seçilmiş tür kısayolları — süs değil, kataloğa giriş.
     */
    return (
      <section
        aria-label="Öne çıkan anime"
        className="reveal relative isolate -mx-4 -mt-4 overflow-hidden sm:-mx-6 lg:-mx-8"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(120% 100% at 14% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.34) 0%, transparent 58%), radial-gradient(90% 80% at 92% 18%, oklch(0.56 0.19 5 / 0.26) 0%, transparent 62%), linear-gradient(180deg, oklch(0.088 0.003 265) 0%, var(--background) 82%)",
          }}
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-40"
          style={{ backgroundImage: "linear-gradient(to top, var(--background), transparent)" }}
        />

        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pb-14 pt-24 sm:px-6 sm:pb-20 sm:pt-28 lg:px-8 lg:pb-24 lg:pt-32">
          <div>
            <p className="flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.3em] text-white/65">
              <span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-sakura" />
              SerialAnime
            </p>
            <h1 className="display-title mt-3 max-w-2xl text-[2.1rem] text-white sm:mt-4 sm:text-[3.4rem] lg:text-[4.25rem]">
              İzlediğin her bölüm burada birikir
            </h1>
            <p className="mt-3 max-w-md text-[0.85rem] leading-relaxed text-white/70 text-pretty sm:mt-4 sm:text-[0.95rem]">
              Kaldığın yerden devam et, sezonun öne çıkanlarını keşfet, aynı akşamı toplulukla paylaş.
            </p>

            <div className="mt-7 flex flex-col gap-2 sm:flex-row">
              <Link
                href="/kayit"
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[0.95rem] font-bold text-black transition-colors hover:bg-white/85 sm:w-auto"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                Ücretsiz katıl
              </Link>
              <Link
                href="/anime"
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 text-[0.95rem] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:w-auto"
              >
                <Info className="size-4" aria-hidden="true" />
                Kataloğa göz at
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-5">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-white/50">Türden başla</p>
            <ul className="flex flex-wrap gap-1.5">
              {FIRST_VISIT_GENRES.map((genre) => (
                <li key={genre}>
                  <Link
                    href={`/anime?tur=${encodeURIComponent(genre)}`}
                    className="press inline-flex h-11 items-center rounded-full border border-white/20 bg-white/5 px-3.5 text-[0.8rem] font-medium text-white/90 transition-colors hover:border-white/45 hover:bg-white/15 hover:text-white"
                  >
                    {labelOf(GENRE_LABELS, genre) ?? genre}
                  </Link>
                </li>
              ))}
            </ul>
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
      className="reveal relative isolate -mx-4 -mt-4 touch-pan-y overflow-hidden bg-black sm:-mx-6 lg:-mx-8"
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
          <span className="absolute inset-0 -z-10 cinema-veil" aria-hidden="true" />
        </>
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(110% 90% at 18% 10%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.34), transparent 62%), linear-gradient(180deg, oklch(0.088 0.003 265), var(--background))",
          }}
        />
      )}

      {/* Slayt ilerlemesi: ince çizgi, afişin dibinde. */}
      {lineup.length > 1 ? (
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-10 flex gap-1 px-4 sm:px-6 lg:px-8">
          {lineup.map((chapter, chapterIndex) => (
            <span key={chapter.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
              {chapterIndex === index ? (
                <span
                  key={`${chapter.id}-${index}`}
                  className={cn("hero-progress block h-full rounded-full bg-white", paused && "[animation-play-state:paused]")}
                />
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mx-auto grid min-h-[34rem] max-w-6xl gap-6 px-5 pb-12 pt-24 sm:min-h-[36rem] sm:px-6 sm:pt-28 lg:min-h-[40rem] lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-end lg:gap-12 lg:px-8 lg:pb-20">
        <div className="flex min-w-0 flex-col justify-end text-white">
          <div className="flex items-center justify-between gap-3">
            <p className="flex shrink-0 items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.3em] text-white/70">
              <span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-sakura" />
              SerialAnime öne çıkan
            </p>
            {viewerName ? (
              <p className="min-w-0 truncate text-[0.78rem] font-medium text-white/55">
                Hoş geldin, <span className="font-semibold text-white">{viewerName}</span>
              </p>
            ) : null}
          </div>

          <h1 className="display-title mt-2 max-w-[36rem] text-[2.05rem] text-white sm:mt-3 sm:text-[3.4rem] lg:text-[4.1rem]">
            {active.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[0.82rem] font-medium text-white/80">
            {score ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 font-semibold text-white ring-1 ring-white/15 backdrop-blur-sm">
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
            {active.genres.slice(0, 3).map((genre) => (
              <span key={genre} className="inline-flex items-center gap-2">
                <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                {labelOf(GENRE_LABELS, genre)}
              </span>
            ))}
          </div>

          {active.synopsis ? (
            <p className="mt-2.5 line-clamp-3 max-w-lg text-[0.84rem] leading-relaxed text-white/75 sm:mt-3 sm:text-[0.97rem]">
              {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
            </p>
          ) : null}

          <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Link
              href={`/anime/${active.slug}/bolum/1`}
              className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-7 text-[0.95rem] font-bold text-black transition-colors hover:bg-white/85 sm:w-auto"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Oynat
            </Link>
            <Link
              href={`/anime/${active.slug}`}
              className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 text-[0.92rem] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:w-auto"
            >
              <Info className="size-4" aria-hidden="true" />
              Ayrıntılar
            </Link>
            <Link
              href={`/anime/${active.slug}`}
              aria-label={`${active.title} sayfasında listeme ekle`}
              className="press hidden size-12 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:grid"
            >
              <Plus className="size-5" aria-hidden="true" />
            </Link>
          </div>

          {/* Telefon: vitrini değiştiren noktalar — dokunma hedefi 44 px. */}
          {lineup.length > 1 ? (
            <div className="mt-5 flex items-center gap-0.5 lg:hidden" role="group" aria-label="Vitrini değiştir">
              {lineup.map((chapter, chapterIndex) => (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setIndex(chapterIndex)}
                  aria-pressed={chapterIndex === index}
                  className="press grid size-11 place-items-center"
                >
                  <span className="sr-only">{chapter.title}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block h-1 rounded-full transition-all",
                      chapterIndex === index ? "w-6 bg-white" : "w-2.5 bg-white/35",
                    )}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {lineup.length > 1 ? (
          <aside aria-label="Sıradaki vitrin" className="hidden min-w-0 flex-col gap-2 lg:flex">
            <p className="text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-white/50">Sıradaki</p>
            <ol className="flex flex-col gap-1.5">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === index;
                return (
                  <li key={chapter.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors",
                        isActive ? "bg-white/12 ring-1 ring-white/25" : "hover:bg-white/10",
                      )}
                    >
                      <span className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-md bg-white/10">
                        {chapter.coverUrl ? (
                          <Image src={chapter.coverUrl} alt="" fill unoptimized sizes="48px" className="object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.85rem] font-semibold text-white">{chapter.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-white/60">
                          {[chapter.seasonYear, chapter.episodes ? `${chapter.episodes} bölüm` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <ChevronRight
                        className={cn("size-4 shrink-0", isActive ? "text-white" : "text-white/35")}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ol>
            <Link
              href="/anime"
              className="press mt-1 inline-flex h-9 items-center gap-1 self-start rounded-full px-2 text-xs font-medium text-white/60 hover:text-white"
            >
              Tüm katalog
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
