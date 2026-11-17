"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, ListVideo, Play } from "lucide-react";
import { EPISODES_PER_SEASON, EPISODES_PER_PAGE, groupEpisodesBySeason } from "@/lib/anime/episodes";
import { cn } from "@/lib/core/cn";

interface EpisodeGridProps {
  slug: string;
  episodes: number[];
  /** Kaldığı bölüm: ızgarada işaretlenir ve sezonu açılışta seçili gelir. */
  resumeEpisode?: number | null;
  /** İzlenmiş (bitirilmiş) bölüm numaraları: kartlarda kalıcı onay işareti gösterilir. */
  watchedEpisodes?: number[];
}

/**
 * Bölüm seçici: sezon sekmeleri → (gerekirse) sayfa aralıkları → bölüm ızgarası.
 * Tek ekranda en fazla 30 bölüm gösterilir; sezon bilgisi olmadığı için 13'lük yayın blokları kullanılır.
 */
export function EpisodeGrid({ slug, episodes, resumeEpisode = null, watchedEpisodes = [] }: EpisodeGridProps) {
  const groups = useMemo(() => groupEpisodesBySeason(episodes), [episodes]);
  const watched = useMemo(() => new Set(watchedEpisodes), [watchedEpisodes]);

  const initialSeason = Math.max(
    0,
    groups.findIndex((group) => resumeEpisode !== null && group.episodes.includes(resumeEpisode)),
  );
  const [seasonIndex, setSeasonIndex] = useState(initialSeason);
  const [pageIndex, setPageIndex] = useState(0);

  const season = groups[seasonIndex] ?? groups[0];
  const page = season?.pages[pageIndex] ?? season?.pages[0];

  return (
    <section
      id="bolumler"
      aria-label="Bölümler"
      className="scroll-mt-[calc(var(--header-h)+1rem)] rounded-xl border border-border bg-card shadow-sm"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-lg font-bold tracking-tight">Bölümler</h2>
        {episodes.length > 0 ? (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ListVideo className="size-3.5" aria-hidden="true" />
            {episodes.length} bölüm · {groups.length} sezon
          </p>
        ) : null}
        {resumeEpisode !== null ? (
          <Link
            href={`/anime/${slug}/bolum/${resumeEpisode}`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-primary"
          >
            <Play className="size-3 fill-current" aria-hidden="true" />
            {resumeEpisode}. bölümden devam et
          </Link>
        ) : null}
      </header>

      {episodes.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">Bölüm bilgisi henüz eklenmedi.</p>
      ) : (
        <div className="p-3 sm:p-4">
          {groups.length > 1 ? (
            <div role="tablist" aria-label="Sezonlar" className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {groups.map((group, index) => (
                <button
                  key={group.label}
                  role="tab"
                  type="button"
                  aria-selected={index === seasonIndex}
                  onClick={() => {
                    setSeasonIndex(index);
                    setPageIndex(0);
                  }}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors",
                    index === seasonIndex
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "border border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {group.label}
                  <span className={cn("text-[0.7rem] tabular-nums", index === seasonIndex ? "opacity-80" : "opacity-60")}>
                    {group.episodes.length}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {season && season.pages.length > 1 ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Bölüm aralığı">
              {season.pages.map((range, index) => (
                <button
                  key={range.label}
                  type="button"
                  aria-pressed={index === pageIndex}
                  onClick={() => setPageIndex(index)}
                  className={cn(
                    "h-8 rounded-lg px-3 text-xs font-bold tabular-nums transition-colors",
                    index === pageIndex ? "bg-accent-soft text-primary ring-1 ring-primary/30" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {range.label}
                </button>
              ))}
            </div>
          ) : null}

          <ul className="stagger mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-7 md:grid-cols-8 lg:grid-cols-10">
            {(page?.episodes ?? []).map((episode) => {
              const isCurrent = episode === resumeEpisode;
              const isWatched = watched.has(episode);
              const stateLabel = isCurrent ? " (kaldığın bölüm)" : isWatched ? " (izlendi)" : "";
              return (
                <li key={episode}>
                  <Link
                    href={`/anime/${slug}/bolum/${episode}`}
                    aria-label={`${episode}. bölümü izle${stateLabel}`}
                    aria-current={isCurrent ? "true" : undefined}
                    className={cn(
                      "group relative flex h-11 items-center justify-center rounded-lg border font-semibold tabular-nums transition-colors",
                      isCurrent
                        ? "border-primary/50 bg-accent-soft text-primary"
                        : isWatched
                          ? "border-border bg-muted/50 text-muted-foreground hover:border-primary hover:bg-accent-soft hover:text-primary"
                          : "border-border bg-card hover:border-primary hover:bg-accent-soft hover:text-primary",
                    )}
                  >
                    <span className="transition-opacity group-hover:opacity-0">{episode}</span>
                    <Play
                      className="absolute size-3.5 fill-current opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    {isWatched || isCurrent ? (
                      <Check
                        className={cn(
                          "absolute right-1 top-1 size-3 group-hover:opacity-0",
                          isCurrent ? "text-primary" : "text-emerald-600 dark:text-emerald-400",
                        )}
                        aria-hidden="true"
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          {episodes.length > EPISODES_PER_SEASON ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Sezonlar 13 bölümlük yayın bloklarına göre ayrılır; her görünümde en fazla {EPISODES_PER_PAGE} bölüm listelenir.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
