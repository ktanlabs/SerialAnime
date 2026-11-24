"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play, X } from "lucide-react";
import type { ContinueWatchingItem } from "@/lib/library/continue-watching";

function formatWatchTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`;
}

/**
 * "İzlemeye devam et" — akış servisi dilinde yatay sahneler.
 *
 * En son bırakılan bölüm geniş bir sahne olur: kapak, üzerine inen perde, bölüm
 * etiketi ve tek bir beyaz "Devam et" kapsülü. Kalan süre ilerleme çubuğunun
 * yanında yazılıdır. Diğerleri yatay rafa dizilir. Kaldırma iyimser çalışır;
 * istek düşerse kart geri gelir.
 */
export function ContinueWatchingRail({ items }: { items: ContinueWatchingItem[] }) {
  const [visible, setVisible] = useState(items);
  const [removing, setRemoving] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();

  if (visible.length === 0) return null;

  const resume = visible[0];
  if (!resume) return null;
  const rest = visible.slice(1);

  async function remove(item: ContinueWatchingItem) {
    setRemoving(item.id);
    setVisible((current) => current.filter((entry) => entry.id !== item.id));
    try {
      const response = await fetch("/api/progress", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: item.id, episode: item.episodeNumber }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setVisible((current) => (current.some((entry) => entry.id === item.id) ? current : [...current, item]));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section aria-label="İzlemeye devam et" className="flex flex-col gap-4">
      <header className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="kicker mb-1.5">Kaldığın yer</p>
          <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">
            İzlemeye devam et
          </h2>
        </div>
        <p className="pb-1 text-[0.74rem] font-semibold tabular-nums text-muted-foreground">
          {visible.length} yapım
        </p>
      </header>

      <AnimatePresence initial={false}>
        <motion.div
          key={resume.id}
          layout={!reduceMotion}
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative"
        >
          <Link
            href={`/anime/${resume.slug}/bolum/${resume.episodeNumber}`}
            className="press group relative isolate block aspect-[16/11] overflow-hidden rounded-3xl bg-muted sm:aspect-[21/9]"
            style={resume.coverColor ? { backgroundColor: resume.coverColor } : undefined}
          >
            {resume.coverUrl ? (
              <Image
                src={resume.coverUrl}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 1024px) 1200px, 100vw"
                className="-z-20 object-cover object-[center_26%] transition-transform duration-[800ms] ease-out group-hover:scale-[1.03]"
              />
            ) : null}
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                backgroundImage:
                  "linear-gradient(to top, oklch(0.05 0.01 300 / 0.94) 0%, oklch(0.05 0.01 300 / 0.55) 38%, transparent 72%)",
              }}
            />

            <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-[0.63rem] font-bold uppercase tracking-[0.14em] text-white ring-1 ring-white/20 backdrop-blur-md sm:left-4 sm:top-4">
              <span className="aurora-bg size-1.5 rounded-full dot-pulse" aria-hidden="true" />
              Kaldığın yer
            </span>

            <span className="absolute inset-x-4 bottom-4 flex flex-col gap-2.5 sm:inset-x-6 sm:bottom-6 sm:max-w-[32rem]">
              <span className="line-clamp-2 text-[1.35rem] font-black leading-[1.05] tracking-[-0.035em] text-white sm:text-[2rem]">
                {resume.title}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.76rem] font-medium text-white/75 sm:text-[0.84rem]">
                <span className="inline-flex h-6 items-center rounded-full bg-white/10 px-2 font-bold text-white ring-1 ring-white/15 backdrop-blur-sm">
                  {resume.episodeNumber}. bölüm
                </span>
                <span>{formatWatchTime(resume.positionSec)} kaldı</span>
                {resume.latestAiredEpisode !== null && resume.latestAiredEpisode > resume.episodeNumber ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1 rounded-full bg-white/40" aria-hidden="true" />
                    {resume.latestAiredEpisode}. bölüm yayında
                  </span>
                ) : null}
              </span>

              <span className="mt-1 flex items-center gap-3">
                <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[0.88rem] font-extrabold text-black shadow-[0_16px_36px_-16px_rgba(0,0,0,0.9)] transition-transform duration-200 group-hover:scale-[1.03]">
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Devam et
                </span>
                <span
                  className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/25"
                  role="progressbar"
                  aria-label={`${resume.title} ${resume.episodeNumber}. bölüm izleme durumu`}
                  aria-valuenow={Math.max(resume.percent, 2)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className="aurora-bg absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${Math.max(resume.percent, 2)}%` }}
                  />
                </span>
                <span className="shrink-0 text-[0.72rem] font-bold tabular-nums text-white/80">
                  %{Math.round(Math.max(resume.percent, 2))}
                </span>
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => void remove(resume)}
            disabled={removing === resume.id}
            aria-label={`${resume.title} ${resume.episodeNumber}. bölümü raftan kaldır`}
            className="icon-pill absolute right-3 top-3 size-9 sm:right-4 sm:top-4 sm:size-10"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </motion.div>
      </AnimatePresence>

      {rest.length > 0 ? (
        <ul className="rail -mx-4 mt-1 gap-2.5 px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <AnimatePresence initial={false}>
            {rest.map((item) => (
              <motion.li
                key={item.id}
                layout={!reduceMotion}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-[16rem] shrink-0 sm:w-[18rem]"
              >
                <Link
                  href={`/anime/${item.slug}/bolum/${item.episodeNumber}`}
                  className="press group relative isolate block aspect-video overflow-hidden rounded-2xl bg-muted"
                  style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                >
                  {item.coverUrl ? (
                    <Image
                      src={item.coverUrl}
                      alt=""
                      fill
                      unoptimized
                      sizes="288px"
                      className="-z-20 object-cover object-[center_28%] transition-transform duration-500 group-hover:scale-[1.05]"
                    />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -z-10"
                    style={{
                      backgroundImage:
                        "linear-gradient(to top, oklch(0.05 0.01 300 / 0.94) 0%, oklch(0.05 0.01 300 / 0.4) 46%, transparent 78%)",
                    }}
                  />
                  <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="grid size-10 place-items-center rounded-full bg-white/95 text-black shadow-lg">
                      <Play className="size-4 translate-x-px fill-current" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="absolute inset-x-3 bottom-3 flex flex-col gap-0.5 pr-8">
                    <span className="line-clamp-1 text-[0.9rem] font-bold tracking-[-0.02em] text-white">
                      {item.title}
                    </span>
                    <span className="text-[0.68rem] font-medium text-white/70">
                      {item.episodeNumber}. bölüm
                      {item.latestAiredEpisode !== null && item.latestAiredEpisode > item.episodeNumber
                        ? " · yeni bölüm"
                        : ""}
                    </span>
                  </span>
                  <span className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/25" aria-hidden="true">
                    <span
                      className="aurora-bg block h-full"
                      style={{ width: `${Math.max(item.percent, 2)}%` }}
                    />
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void remove(item)}
                  disabled={removing === item.id}
                  aria-label={`${item.title} ${item.episodeNumber}. bölümü raftan kaldır`}
                  className="press absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75 disabled:opacity-50"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
    </section>
  );
}
