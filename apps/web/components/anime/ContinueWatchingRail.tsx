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
 * Ana sayfa rafı: yarıda bırakılan bölümler. Kart üzerinde kapak, bölüm etiketi,
 * ilerleme çubuğu ve kaldığın saniye; üzerine gelince oynat simgesi belirir.
 * İstenmeyen bölüm tek dokunuşla raftan kaldırılır (kütüphane kaydı korunur).
 */
export function ContinueWatchingRail({ items }: { items: ContinueWatchingItem[] }) {
  const [visible, setVisible] = useState(items);
  const [removing, setRemoving] = useState<number | null>(null);

  if (visible.length === 0) return null;

  async function remove(item: ContinueWatchingItem) {
    setRemoving(item.id);
    // İyimser kaldırma: başarısız olursa kart geri gelir.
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
        <div>
          <p className="eyebrow">Senin için</p>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Kaldığın yerden devam et</h2>
        </div>
        <p className="hidden text-xs text-muted sm:block">Raftan kaldırmak için × işaretine dokun</p>
      </div>

      <ul className="rail -mx-4 mt-3 px-4 pb-1 sm:-mx-5 sm:px-5">
        {visible.map((item) => (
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
                <span className="absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="grid size-8 place-items-center rounded-full bg-white/90 text-black">
                    <Play className="size-4 fill-current" aria-hidden="true" />
                  </span>
                </span>
              </span>

              <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                <span className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</span>
                <span className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>{item.episodeNumber}. bölüm</span>
                  <span className="tabular-nums">{formatWatchTime(item.positionSec)}</span>
                </span>
                <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className="accent-gradient block h-full rounded-full"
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
              className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-surface-2 text-muted transition-colors hover:bg-surface-3 hover:text-fg disabled:opacity-50"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
