"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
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
 * En son bırakılan bölüm mobilde ekran genişliğinde 16:9 bir sahne olur; başlık ve
 * kalan süre görselin üstünde, ilerleme çubuğu sahnenin alt kenarındadır. Diğerleri
 * yatay rafa dizilir. Kaldırma iyimser çalışır, istek düşerse kart geri gelir.
 */
export function ContinueWatchingRail({ items }: { items: ContinueWatchingItem[] }) {
  const [visible, setVisible] = useState(items);
  const [removing, setRemoving] = useState<number | null>(null);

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
    <section aria-label="İzlemeye devam et" className="flex flex-col gap-2.5">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[1.05rem] font-bold tracking-[-0.03em] sm:text-[1.35rem]">
          İzlemeye devam et
        </h2>
      </header>

      <div className="relative -mx-4 sm:mx-0">
        <Link
          href={`/anime/${resume.slug}/bolum/${resume.episodeNumber}`}
          className="press group relative isolate block aspect-video overflow-hidden bg-muted sm:rounded-lg"
          style={resume.coverColor ? { backgroundColor: resume.coverColor } : undefined}
        >
          {resume.coverUrl ? (
            <Image
              src={resume.coverUrl}
              alt=""
              fill
              unoptimized
              sizes="(min-width: 640px) 768px, 100vw"
              className="-z-20 object-cover object-[center_28%]"
            />
          ) : null}
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              backgroundImage:
                "linear-gradient(to top, oklch(0 0 0 / 0.88) 0%, oklch(0 0 0 / 0.4) 38%, transparent 72%)",
            }}
          />

          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-black/60 px-2 py-1 text-[0.64rem] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
            <Play className="size-3 fill-current" aria-hidden="true" />
            Kaldığın yer
          </span>

          <span
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center"
          >
            <span className="grid size-14 place-items-center rounded-full bg-white/95 text-black shadow-lg transition-transform duration-200 group-hover:scale-105 sm:size-16">
              <Play className="size-5 translate-x-px fill-current" />
            </span>
          </span>

          <span className="absolute inset-x-3 bottom-4 flex flex-col gap-0.5 sm:inset-x-4">
            <span className="line-clamp-2 text-[1.05rem] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[1.2rem]">
              {resume.title}
            </span>
            <span className="text-[0.74rem] font-medium text-white/70 sm:text-[0.8rem]">
              {resume.episodeNumber}. bölüm · {formatWatchTime(resume.positionSec)} kaldı
              {resume.latestAiredEpisode !== null && resume.latestAiredEpisode > resume.episodeNumber
                ? ` · ${resume.latestAiredEpisode}. bölüm yayında`
                : ""}
            </span>
          </span>

          <span
            className="absolute inset-x-0 bottom-0 block h-1 bg-white/25"
            role="progressbar"
            aria-label={`${resume.title} ${resume.episodeNumber}. bölüm izleme durumu`}
            aria-valuenow={Math.max(resume.percent, 2)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span
              className="block h-full bg-primary"
              style={{ width: `${Math.max(resume.percent, 2)}%` }}
            />
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void remove(resume)}
          disabled={removing === resume.id}
          aria-label={`${resume.title} ${resume.episodeNumber}. bölümü raftan kaldır`}
          className="press absolute right-2 top-2 grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75 disabled:opacity-50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {rest.length > 0 ? (
        <ul className="rail -mx-4 mt-1 gap-2.5 px-4 pb-1 sm:mx-0 sm:px-0">
          {rest.map((item) => (
            <li key={item.id} className="relative w-[15.5rem] shrink-0 sm:w-[17rem]">
              <Link
                href={`/anime/${item.slug}/bolum/${item.episodeNumber}`}
                className="press group relative isolate block aspect-video overflow-hidden rounded-lg bg-muted"
                style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
              >
                {item.coverUrl ? (
                  <Image
                    src={item.coverUrl}
                    alt=""
                    fill
                    unoptimized
                    sizes="248px"
                    className="-z-20 object-cover object-[center_28%]"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -z-10"
                  style={{
                    backgroundImage:
                      "linear-gradient(to top, oklch(0 0 0 / 0.9) 0%, oklch(0 0 0 / 0.35) 46%, transparent 78%)",
                  }}
                />
                <span className="absolute inset-x-2.5 bottom-3 flex flex-col gap-0.5 pr-6">
                  <span className="line-clamp-1 text-[0.86rem] font-bold text-white">{item.title}</span>
                  <span className="text-[0.68rem] font-medium text-white/70">
                    {item.episodeNumber}. bölüm
                    {item.latestAiredEpisode !== null && item.latestAiredEpisode > item.episodeNumber
                      ? " · yeni bölüm"
                      : ""}
                  </span>
                </span>
                <span
                  className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/25"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full bg-primary"
                    style={{ width: `${Math.max(item.percent, 2)}%` }}
                  />
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void remove(item)}
                disabled={removing === item.id}
                aria-label={`${item.title} ${item.episodeNumber}. bölümü raftan kaldır`}
                className="press absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75 disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
