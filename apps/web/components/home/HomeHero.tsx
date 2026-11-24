"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { ChevronRight, Info, Play, Plus, Star } from "lucide-react";
import { FORMAT_LABELS, GENRE_LABELS, labelOf } from "@serialanime/shared";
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

/** Vitrin perdesi: alt kenar sayfa zeminine dikişsiz bağlanır, sol taraf metni taşır. */
const HERO_SCRIM = [
  "linear-gradient(to top, var(--background) 0%, oklch(0.118 0.012 300 / 0.94) 15%, oklch(0.118 0.012 300 / 0.45) 52%, oklch(0.06 0.01 300 / 0.25) 100%)",
  "linear-gradient(to right, oklch(0.05 0.01 300 / 0.88) 0%, oklch(0.05 0.01 300 / 0.35) 52%, transparent 82%)",
  "radial-gradient(120% 90% at 82% 8%, oklch(0.72 0.2 22 / 0.22), transparent 60%)",
].join(", ");

const STAGE: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.075, delayChildren: 0.06 } },
};

const LINE: Variants = {
  hidden: { opacity: 0, y: 26, filter: "blur(6px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.75, ease: EASE },
  },
};

/**
 * Ana sayfa vitrini — akış servisi açılışı.
 *
 * Mobilde ekranın neredeyse tamamını kaplayan tek bir afiş; künye afişin üstüne
 * yığılır. Görsel yavaşça nefes alır (Ken Burns), slaytlar çapraz geçişle
 * değişir, metin her slaytta sırayla açılır. Eylemler kapsüldür: beyaz "Oynat"
 * birincil, cam "Ayrıntılar" ikincil, yuvarlak "+" liste kısayolu.
 *
 * Otomatik dönüş 9 sn; fare, dokunma ve odak onu durdurur. Hareket azaltma
 * tercihine saygı duyar. Kaydırma ile slayt değişir.
 */
export function HomeHero({ items, viewerName }: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  const lineup = items.slice(0, 3);
  const active = lineup[Math.min(index, Math.max(lineup.length - 1, 0))] ?? null;
  const lineupLength = lineup.length;

  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const lastSwipeAt = useRef(0);

  useEffect(() => {
    if (paused || lineupLength < 2 || reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % lineupLength);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused, lineupLength, reduceMotion]);

  if (!active) {
    /*
     * İlk ziyaret vitrini: katalog boşken boş kart yerine markanın ilk izlenimi.
     * Tek başlık, tek cümle, iki kapsül eylem.
     */
    return (
      <section
        aria-label="SerialAnime"
        className="relative isolate -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] flex min-h-[36rem] flex-col justify-end overflow-hidden bg-[#07070c] pb-10 sm:-mx-6 sm:min-h-[40rem] sm:pb-14 lg:-mx-8"
      >
        <span
          aria-hidden="true"
          className="glow-drift absolute -top-32 right-[-10%] -z-10 size-[34rem] rounded-full opacity-80 blur-3xl"
          style={{ backgroundImage: "var(--aurora)" }}
        />
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[#07070c]/40" />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "linear-gradient(to top, var(--background) 0%, oklch(0.08 0.01 300 / 0.72) 45%, oklch(0.05 0.01 300 / 0.35) 100%)",
          }}
        />

        <motion.div
          className="mx-auto flex w-full max-w-3xl flex-col px-4 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2.5rem)] sm:px-6 lg:px-8"
          variants={STAGE}
          initial="hidden"
          animate="show"
        >
          <motion.p variants={LINE} className="kicker-plain text-white/70">
            <span className="aurora-bg size-1.5 rounded-full dot-pulse" aria-hidden="true" />
            SerialAnime
          </motion.p>
          <motion.h1
            variants={LINE}
            className="display-title mt-3 max-w-[13ch] text-[clamp(2.7rem,10vw,4.6rem)] text-white"
          >
            Her bölüm,
            <br />
            kaldığın yerden.
          </motion.h1>
          <motion.p
            variants={LINE}
            className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-white/70 text-pretty sm:text-[1.05rem]"
          >
            Sezonun öne çıkanlarını keşfet, izleme geçmişini tek yerde tut, aynı akşamı toplulukla paylaş.
          </motion.p>

          <motion.div variants={LINE} className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link href="/kayit" className="cta-primary">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Ücretsiz başla
            </Link>
            <Link href="/anime" className="cta-ghost">
              <Info className="size-4" aria-hidden="true" />
              Kataloğa göz at
            </Link>
          </motion.div>
        </motion.div>
      </section>
    );
  }

  const score = active.averageScore ? (active.averageScore / 20).toFixed(1) : null;
  const image = active.bannerUrl ?? active.coverUrl;
  const genres = active.genres.slice(0, 2).map((genre) => labelOf(GENRE_LABELS, genre));
  const meta = [
    labelOf(FORMAT_LABELS, active.format),
    active.seasonYear,
    active.episodes ? `${active.episodes} bölüm` : null,
    active.durationMin ? `${active.durationMin} dk` : null,
  ].filter((part): part is string | number => Boolean(part));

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
      className="relative isolate -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] flex min-h-[36rem] touch-pan-y flex-col justify-end overflow-hidden bg-[#07070c] sm:-mx-6 sm:min-h-[40rem] lg:-mx-8 lg:min-h-[46rem]"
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
        <AnimatePresence initial={false}>
          <motion.div
            key={active.id}
            className="absolute inset-0 -z-20"
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1 }, scale: { duration: 1.8, ease: EASE } }}
          >
            <Image
              src={image}
              alt=""
              fill
              priority={index === 0}
              unoptimized
              draggable={false}
              sizes="100vw"
              className="ken-burns object-cover object-[center_22%] pointer-events-none"
            />
          </motion.div>
        </AnimatePresence>
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(110% 90% at 18% 10%, oklch(0.72 0.2 22 / 0.4), transparent 62%), linear-gradient(180deg, #07070c, #0d0d16)",
          }}
        />
      )}

      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{ backgroundImage: HERO_SCRIM }}
      />

      {/* Vitrin seçimi: alt çubuk. Dokunma hedefi çubuğun tamamı (≥ 44 px). */}
      <div className="relative mx-auto mt-auto w-full max-w-3xl px-4 pb-6 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+4rem)] sm:px-6 sm:pb-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <p className="kicker-plain min-w-0 text-white/75">
            <span className="aurora-bg size-1.5 shrink-0 rounded-full dot-pulse" aria-hidden="true" />
            Bugünün vitrini
          </p>
          {viewerName ? (
            <p className="min-w-0 truncate text-[0.74rem] font-medium text-white/55">
              Hoş geldin, <span className="font-bold text-white">{viewerName}</span>
            </p>
          ) : null}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            variants={STAGE}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, y: -10, transition: { duration: 0.22, ease: "easeIn" } }}
            className="mt-3"
          >
            <motion.div variants={LINE} className="flex flex-wrap items-center gap-1.5">
              {score ? (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[0.76rem] font-bold tabular-nums text-white ring-1 ring-white/20 backdrop-blur-md">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                  <span className="sr-only">AniList puanı</span>
                </span>
              ) : null}
              {meta.map((part) => (
                <span
                  key={String(part)}
                  className="inline-flex h-7 items-center rounded-full bg-white/10 px-2.5 text-[0.72rem] font-semibold text-white/85 ring-1 ring-white/10 backdrop-blur-md"
                >
                  {part}
                </span>
              ))}
              {active.durationMin === null && genres[0] ? (
                <span className="inline-flex h-7 items-center rounded-full bg-white/10 px-2.5 text-[0.72rem] font-semibold text-white/85 ring-1 ring-white/10 backdrop-blur-md">
                  {genres[0]}
                </span>
              ) : null}
            </motion.div>

            <motion.h1
              variants={LINE}
              className="display-title mt-2 max-w-[15ch] text-[clamp(2.4rem,9.5vw,4.5rem)] text-white text-balance"
            >
              {active.title}
            </motion.h1>

            <motion.div
              variants={LINE}
              className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.78rem] font-medium text-white/70 sm:text-[0.85rem]"
            >
              {genres.map((genre, genreIndex) => (
                <span key={genre} className="inline-flex items-center gap-2">
                  {genreIndex === 0 ? null : (
                    <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                  )}
                  {genre}
                </span>
              ))}
              {active.episodes ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                  {active.seasonYear ?? ""}
                  {active.seasonYear ? " · " : ""}
                  {active.episodes} bölüm
                </span>
              ) : null}
            </motion.div>

            {active.synopsis ? (
              <motion.p
                variants={LINE}
                className="mt-3 line-clamp-3 max-w-xl text-[0.88rem] leading-relaxed text-white/75 text-pretty sm:text-[0.98rem]"
              >
                {active.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </motion.p>
            ) : null}

            <motion.div variants={LINE} className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link href={`/anime/${active.slug}/bolum/1`} className="cta-primary group/play">
                <Play
                  className="size-4 fill-current transition-transform duration-200 group-hover/play:scale-110"
                  aria-hidden="true"
                />
                Oynat
              </Link>
              <Link href={`/anime/${active.slug}`} className="cta-ghost">
                <Info className="size-4" aria-hidden="true" />
                Ayrıntılar
              </Link>
              <Link
                href={`/anime/${active.slug}#liste`}
                aria-label={`${active.title} için listeye ekle`}
                className="icon-pill"
              >
                <Plus className="size-5" aria-hidden="true" />
              </Link>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {lineup.length > 1 ? (
          <div
            className="mt-6 flex items-center gap-3 border-t border-white/10 pt-4"
            role="group"
            aria-label="Vitrini değiştir"
          >
            <ol className="flex flex-1 items-start gap-1.5">
              {lineup.map((chapter, chapterIndex) => {
                const isActive = chapterIndex === index;
                return (
                  <li key={chapter.id} className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setIndex(chapterIndex)}
                      aria-pressed={isActive}
                      aria-label={`${chapterIndex + 1}. vitrin: ${chapter.title}`}
                      className="press group flex h-11 w-full flex-col justify-center gap-2 text-left"
                    >
                      <span
                        className={cn(
                          "hidden min-w-0 truncate text-[0.68rem] font-semibold transition-colors sm:block",
                          isActive ? "text-white" : "text-white/45 group-hover:text-white/70",
                        )}
                      >
                        {String(chapterIndex + 1).padStart(2, "0")} · {chapter.title}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative block h-[3px] w-full overflow-hidden rounded-full transition-colors",
                          isActive ? "bg-white/25" : "bg-white/10",
                        )}
                      >
                        {isActive ? (
                          <span
                            key={`${chapter.id}-${index}`}
                            className={cn(
                              "hero-progress block h-full rounded-full",
                              paused && "[animation-play-state:paused]",
                            )}
                            style={{ backgroundImage: "var(--aurora)" }}
                          />
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <span
              aria-hidden="true"
              className="shrink-0 pb-0.5 text-[0.7rem] font-bold tabular-nums text-white/55"
            >
              {String(index + 1).padStart(2, "0")}
              <span className="text-white/30"> / {String(lineup.length).padStart(2, "0")}</span>
            </span>
          </div>
        ) : null}

        <p className="mt-2 hidden items-center gap-1 text-[0.68rem] font-medium text-white/40 sm:flex">
          Kaydırarak ya da dokunarak vitrini değiştir
          <ChevronRight className="size-3" aria-hidden="true" />
        </p>
      </div>
    </section>
  );
}
