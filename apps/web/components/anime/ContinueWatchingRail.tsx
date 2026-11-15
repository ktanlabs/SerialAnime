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
 * "Kaldığın yerden devam et": en son bırakılan bölüm büyük bir devam kartı olur,
 * kalanlar yatay rafa dizilir. Karttan kaldırma iyimser çalışır, istek düşerse kart geri gelir.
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
    <section aria-label="Kaldığın yerden devam et">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Kaldığın yerden devam et</h2>
      </div>

      <div className="relative mt-3">
        <Link
          href={`/anime/${resume.slug}/bolum/${resume.episodeNumber}`}
          className="group flex items-stretch gap-3 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-2.5 pr-12 shadow-card transition-colors hover:border-line-strong sm:gap-4 sm:p-3 sm:pr-14"
        >
          <span
            className="relative block h-[7rem] w-[4.9rem] shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.5rem)] bg-surface-2 sm:h-32 sm:w-[5.6rem]"
            style={resume.coverColor ? { backgroundColor: resume.coverColor } : undefined}
          >
            {resume.coverUrl ? (
              <Image src={resume.coverUrl} alt="" fill unoptimized sizes="90px" className="object-cover" />
            ) : null}
          </span>

          <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
            <span className="text-xs font-semibold text-accent">Devam ediyor</span>
            <span className="line-clamp-2 font-display text-lg font-bold leading-tight tracking-tight">{resume.title}</span>
            <span className="text-sm text-muted-foreground">
              {resume.episodeNumber}. bölüm · kaldığın yer {formatWatchTime(resume.positionSec)}
            </span>
            <span className="mt-1 flex items-center gap-2">
              <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                <span className="accent-gradient block h-full rounded-full" style={{ width: `${Math.max(resume.percent, 2)}%` }} />
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">%{resume.percent}</span>
            </span>
          </span>

          <span
            className="hidden shrink-0 place-items-center self-center rounded-full bg-accent text-accent-fg shadow-sm transition-transform group-hover:scale-105 sm:grid sm:size-12"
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
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {rest.length > 0 ? (
        <ul className="rail -mx-3 mt-3 px-3 pb-1 sm:-mx-5 sm:px-5">
          {rest.map((item) => (
            <li key={item.id} className="relative w-[15.5rem] shrink-0 sm:w-[17rem]">
              <Link
                href={`/anime/${item.slug}/bolum/${item.episodeNumber}`}
                className="group flex gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2.5 pr-9 shadow-sm transition-colors hover:border-line-strong hover:bg-surface-2"
              >
                <span
                  className="relative block h-[4.75rem] w-[3.4rem] shrink-0 overflow-hidden rounded-[calc(var(--radius-card)-0.5rem)] bg-surface-2"
                  style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                >
                  {item.coverUrl ? (
                    <Image src={item.coverUrl} alt="" fill unoptimized sizes="54px" className="object-cover" />
                  ) : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</span>
                  <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{item.episodeNumber}. bölüm</span>
                    <span className="tabular-nums">{formatWatchTime(item.positionSec)}</span>
                  </span>
                  <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-surface-3">
                    <span className="accent-gradient block h-full rounded-full" style={{ width: `${Math.max(item.percent, 2)}%` }} />
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void remove(item)}
                disabled={removing === item.id}
                aria-label={`${item.title} ${item.episodeNumber}. bölümü raftan kaldır`}
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-surface-2 text-muted-foreground transition-colors hover:bg-surface-3 hover:text-fg disabled:opacity-50"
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
