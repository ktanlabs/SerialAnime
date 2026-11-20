"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Play, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/core/cn";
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
 * "Kaldığın yerden devam et": en son bırakılan bölüm büyük devam kartı,
 * kalanlar yatay rafa dizilir. Kaldırma iyimser çalışır, istek düşerse kart geri gelir.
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
    <section aria-label="Kaldığın yerden devam et" className="flex flex-col gap-3">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">İzlemeye devam</p>
          <h2 className="mt-0.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">
            Kaldığın yerden devam et
          </h2>
        </div>
      </header>

      <div className="relative">
        <Link
          href={`/anime/${resume.slug}/bolum/${resume.episodeNumber}`}
          className="press group flex items-stretch gap-3 overflow-hidden rounded-xl bg-card p-2.5 pr-11 ring-1 ring-foreground/10 hover:ring-foreground/20 sm:gap-4 sm:p-3 sm:pr-14"
        >
          <span
            className="relative block h-[7rem] w-[4.9rem] shrink-0 overflow-hidden rounded-lg bg-muted sm:h-32 sm:w-[5.6rem]"
            style={resume.coverColor ? { backgroundColor: resume.coverColor } : undefined}
          >
            {resume.coverUrl ? (
              <Image src={resume.coverUrl} alt="" fill unoptimized sizes="90px" className="object-cover" />
            ) : null}
          </span>

          <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
            <span className="text-[0.68rem] font-semibold tracking-wide text-primary uppercase">Devam ediyor</span>
            <span className="line-clamp-2 text-base font-semibold leading-tight tracking-[-0.02em] sm:text-lg">
              {resume.title}
            </span>
            {resume.latestAiredEpisode !== null && resume.latestAiredEpisode > resume.episodeNumber ? (
              <span className="inline-flex w-fit items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[0.7rem] font-semibold text-primary">
                <Sparkles className="size-3" aria-hidden="true" />
                {resume.latestAiredEpisode}. bölüm yayında
              </span>
            ) : null}
            <span className="text-[0.8rem] text-muted-foreground">
              {resume.episodeNumber}. bölüm · kaldığın yer {formatWatchTime(resume.positionSec)}
            </span>
            <span className="mt-1 flex items-center gap-2">
              <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${Math.max(resume.percent, 2)}%` }}
                />
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                %{resume.percent}
              </span>
            </span>
          </span>

          <span
            className="hidden shrink-0 place-items-center self-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-105 sm:grid sm:size-12"
            aria-hidden="true"
          >
            <Play className="size-5 fill-current" />
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void remove(resume)}
          disabled={removing === resume.id}
          aria-label={`${resume.title} ${resume.episodeNumber}. bölümü raftan kaldır`}
          className="press absolute right-2 top-2 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {rest.length > 0 ? (
        <ul className="rail pb-1">
          {rest.map((item) => (
            <li key={item.id} className="relative w-[15.5rem] shrink-0 sm:w-[17rem]">
              <Link
                href={`/anime/${item.slug}/bolum/${item.episodeNumber}`}
                className="press flex gap-3 rounded-xl bg-card p-2.5 pr-9 ring-1 ring-foreground/10 hover:bg-muted/40 hover:ring-foreground/20"
              >
                <span
                  className="relative block h-[4.75rem] w-[3.4rem] shrink-0 overflow-hidden rounded-md bg-muted"
                  style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                >
                  {item.coverUrl ? (
                    <Image src={item.coverUrl} alt="" fill unoptimized sizes="54px" className="object-cover" />
                  ) : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</span>
                  <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {item.episodeNumber}. bölüm
                      {item.latestAiredEpisode !== null && item.latestAiredEpisode > item.episodeNumber ? (
                        <span className="ml-1 font-semibold text-primary">yeni</span>
                      ) : null}
                    </span>
                    <span className="tabular-nums">{formatWatchTime(item.positionSec)}</span>
                  </span>
                  <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(item.percent, 2)}%` }}
                    />
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void remove(item)}
                disabled={removing === item.id}
                aria-label={`${item.title} ${item.episodeNumber}. bölümü raftan kaldır`}
                className={cn(
                  "press absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50",
                )}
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
