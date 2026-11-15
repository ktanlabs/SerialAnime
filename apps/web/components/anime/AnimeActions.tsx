"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { Bookmark, Check, Heart, Minus, Plus, X } from "lucide-react";
import {
  EMPTY_LIBRARY_ENTRY,
  LIBRARY_STATUSES,
  LIBRARY_STATUS_LABELS,
  type LibraryEntryDto,
  type LibraryStatus,
} from "@serialanime/shared";
import { StarRating } from "@/components/anime/StarRating";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { cn } from "@/lib/core/cn";

interface AnimeActionsProps {
  animeId: number;
  totalEpisodes: number | null;
  /** Oturum yoksa null. */
  initialEntry: LibraryEntryDto | null;
  community: { ratingAverage: number | null; ratingCount: number; likeCount: number; saveCount: number };
}

type Patch = Partial<{
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
  liked: boolean;
  saved: boolean;
}>;

const ERROR_TEXT = "Kaydedilemedi. Bağlantını kontrol edip tekrar dene.";

/**
 * Puan, beğeni, kaydet ve izleme durumu. Değişiklikler ANINDA arayüze yansır (iyimser güncelleme),
 * istekler sıraya girer, hata olursa önceki hale döner. Kural ve doğrulama sunucudadır.
 */
export function AnimeActions({ animeId, totalEpisodes, initialEntry, community }: AnimeActionsProps) {
  const base = initialEntry ?? EMPTY_LIBRARY_ENTRY;
  const [entry, setEntry] = useState<LibraryEntryDto>(base);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const latest = useRef<LibraryEntryDto>(base);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const inflight = useRef(0);

  const commit = useCallback((next: LibraryEntryDto) => {
    latest.current = next;
    setEntry(next);
  }, []);

  const save = useCallback(
    (patch: Patch) => {
      setError(null);
      const previous = latest.current;
      // İyimser güncelleme: yalnızca sunucu kuralına bağlı olmayan alanlar birebir yansıtılır.
      commit({ ...previous, ...patch });
      inflight.current += 1;

      queue.current = queue.current.then(async () => {
        try {
          const response = await fetch(`/api/library/${animeId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          });
          if (!response.ok) throw new Error(String(response.status));
          const dto = (await response.json()) as LibraryEntryDto;
          inflight.current -= 1;
          // Sırada başka istek varsa onun sonucunu bekle (araya girip görüntüyü zıplatma).
          if (inflight.current === 0) commit(dto);
        } catch {
          inflight.current -= 1;
          commit(previous);
          setError(ERROR_TEXT);
        }
      });
    },
    [animeId, commit],
  );

  if (initialEntry === null) {
    return (
      <section aria-label="Puan ve liste" className="rounded-card border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Puan ver, kaydet, listene ekle</h2>
        <p className="mt-1 text-sm text-muted-foreground">Bunun için giriş yapman gerekiyor.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/giris"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
          >
            Giriş yap
          </Link>
          <Link
            href="/kayit"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-muted px-6 font-semibold"
          >
            Kayıt ol
          </Link>
        </div>
      </section>
    );
  }

  const likeCount = community.likeCount + Number(entry.liked) - Number(base.liked);
  const saveCount = community.saveCount + Number(entry.saved) - Number(base.saved);
  const statusLabel = entry.status ? LIBRARY_STATUS_LABELS[entry.status] : "Listeye ekle";
  const showProgress = entry.status !== null && entry.status !== "planned";
  const maxEpisodes = totalEpisodes && totalEpisodes > 0 ? totalEpisodes : 10_000;

  return (
    <section aria-label="Puan ve liste" className="rounded-card border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className={cn(
            "flex h-12 flex-1 items-center justify-center gap-2 rounded-lg px-5 font-semibold",
            entry.status ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
          )}
        >
          {entry.status ? <Check className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
          {statusLabel}
        </button>

        <div className="flex flex-col items-center">
          <IconButton
            label={entry.liked ? "Beğeniyi kaldır" : "Beğen"}
            aria-pressed={entry.liked}
            onClick={() => save({ liked: !entry.liked })}
          >
            <Heart className={cn("size-6", entry.liked && "fill-sakura text-sakura")} aria-hidden="true" />
          </IconButton>
          <span className="-mt-1 text-xs text-muted-foreground tabular-nums">{Math.max(likeCount, 0)}</span>
        </div>

        <div className="flex flex-col items-center">
          <IconButton
            label={entry.saved ? "Kaydedilenlerden çıkar" : "Kaydet"}
            aria-pressed={entry.saved}
            onClick={() => save({ saved: !entry.saved })}
          >
            <Bookmark className={cn("size-6", entry.saved && "fill-primary text-primary")} aria-hidden="true" />
          </IconButton>
          <span className="-mt-1 text-xs text-muted-foreground tabular-nums">{Math.max(saveCount, 0)}</span>
        </div>
      </div>

      {showProgress ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {entry.episodesWatched}
          {totalEpisodes ? ` / ${totalEpisodes}` : ""} bölüm izlendi
        </p>
      ) : null}

      <div className="mt-4 border-t border-border pt-4">
        <StarRating value={entry.rating} onChange={(rating) => save({ rating })} />
        {community.ratingAverage !== null ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Topluluk puanı: <span className="font-semibold text-foreground">{community.ratingAverage.toString().replace(".", ",")}</span> / 5
            {` (${community.ratingCount} oy)`}
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="İzleme durumu"
        hideTitle
        contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-sheet bg-card text-foreground shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
          <h2 className="text-lg font-semibold">İzleme durumu</h2>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>

        <div className="overflow-y-auto p-4">
          <div role="radiogroup" aria-label="Durum" className="flex flex-col gap-2">
            {LIBRARY_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                role="radio"
                aria-checked={entry.status === status}
                onClick={() => save({ status })}
                className={cn(
                  "flex h-12 items-center justify-between rounded-xl border px-4 text-left font-medium",
                  entry.status === status ? "border-primary bg-accent-soft text-primary" : "border-border bg-card",
                )}
              >
                {LIBRARY_STATUS_LABELS[status]}
                {entry.status === status ? <Check className="size-5" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>

          {showProgress ? (
            <div className="mt-5">
              <p className="text-sm font-semibold">İzlenen bölüm</p>
              <div className="mt-2 flex items-center gap-3">
                <IconButton
                  label="Bir bölüm azalt"
                  disabled={entry.episodesWatched <= 0}
                  onClick={() => save({ episodesWatched: Math.max(entry.episodesWatched - 1, 0) })}
                  className="border border-border"
                >
                  <Minus className="size-5" aria-hidden="true" />
                </IconButton>
                <span className="min-w-16 text-center text-2xl font-semibold tabular-nums">
                  {entry.episodesWatched}
                  {totalEpisodes ? <span className="text-base text-muted-foreground"> / {totalEpisodes}</span> : null}
                </span>
                <IconButton
                  label="Bir bölüm artır"
                  disabled={entry.episodesWatched >= maxEpisodes}
                  onClick={() => save({ episodesWatched: Math.min(entry.episodesWatched + 1, maxEpisodes) })}
                  className="border border-border"
                >
                  <Plus className="size-5" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          ) : null}

          {entry.status ? (
            <button
              type="button"
              onClick={() => save({ status: null, episodesWatched: 0 })}
              className="mt-5 h-12 w-full rounded-lg bg-muted px-6 font-semibold text-destructive"
            >
              Listeden kaldır
            </button>
          ) : null}
        </div>
      </Sheet>
    </section>
  );
}
