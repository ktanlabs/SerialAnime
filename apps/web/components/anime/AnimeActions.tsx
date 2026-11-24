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
      <section aria-label="Puan ve liste" className="mt-3 flex flex-col gap-3 border-y border-border py-3.5 sm:py-4">
        <h2 className="text-[0.95rem] font-bold">Puan ver, kaydet, listene ekle</h2>
        <p className="mt-1 text-sm text-muted-foreground">Bunun için giriş yapman gerekiyor.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/giris"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-foreground px-6 font-bold text-background"
          >
            Giriş yap
          </Link>
          <Link
            href="/kayit"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-foreground/12 bg-foreground/5 px-6 font-bold"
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
    <section aria-label="Puan ve liste" className="mt-4 flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            className={cn(
              "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition-colors sm:w-auto",
              entry.status
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-foreground/5 text-foreground ring-1 ring-foreground/10 hover:bg-foreground/10",
            )}
          >
            {entry.status ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
            {statusLabel}
          </button>

          {/* Beğeni ve kaydet: sayı düğmenin içinde, ayrı etiket satırı yok. */}
          <button
            type="button"
            aria-pressed={entry.liked}
            aria-label={entry.liked ? "Beğeniyi kaldır" : "Beğen"}
            onClick={() => save({ liked: !entry.liked })}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold tabular-nums transition-colors",
              entry.liked
                ? "bg-sakura/15 text-sakura ring-1 ring-sakura/25"
                : "bg-foreground/5 text-muted-foreground ring-1 ring-foreground/10 hover:bg-foreground/10 hover:text-foreground",
            )}
          >
            <Heart className={cn("size-4", entry.liked && "fill-current")} aria-hidden="true" />
            {Math.max(likeCount, 0)}
            <span className="sr-only">beğeni</span>
          </button>

          <button
            type="button"
            aria-pressed={entry.saved}
            aria-label={entry.saved ? "Kaydedilenlerden çıkar" : "Kaydet"}
            onClick={() => save({ saved: !entry.saved })}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold tabular-nums transition-colors",
              entry.saved
                ? "bg-primary/15 text-primary ring-1 ring-primary/25"
                : "bg-foreground/5 text-muted-foreground ring-1 ring-foreground/10 hover:bg-foreground/10 hover:text-foreground",
            )}
          >
            <Bookmark className={cn("size-4", entry.saved && "fill-current")} aria-hidden="true" />
            {Math.max(saveCount, 0)}
            <span className="sr-only">kaydetme</span>
          </button>
        </div>

        <div className="flex shrink-0 flex-col gap-1 sm:items-end sm:border-l sm:border-border sm:pl-6">
          <StarRating value={entry.rating} onChange={(rating) => save({ rating })} />
          {community.ratingAverage !== null ? (
            <p className="text-xs text-muted-foreground">
              Topluluk <span className="font-semibold text-foreground">{community.ratingAverage.toString().replace(".", ",")}</span> / 5
              {` · ${community.ratingCount} oy`}
            </p>
          ) : null}
        </div>
      </div>

      {showProgress ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {entry.episodesWatched}
          {totalEpisodes ? ` / ${totalEpisodes}` : ""} bölüm izlendi
        </p>
      ) : null}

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
                  "flex h-12 items-center justify-between rounded-full border px-5 text-left font-semibold",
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
              className="mt-5 h-12 w-full rounded-full bg-muted px-6 font-semibold text-destructive"
            >
              Listeden kaldır
            </button>
          ) : null}
        </div>
      </Sheet>
    </section>
  );
}
