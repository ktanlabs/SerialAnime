"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, ChevronDown, Play } from "lucide-react";
import { groupEpisodesBySeason } from "@/lib/anime/episodes";
import { cn } from "@/lib/core/cn";

export interface EpisodeProgress {
  /** 0–100. */
  percent: number;
  completed: boolean;
}

interface EpisodeGridProps {
  slug: string;
  episodes: number[];
  /** Kaldığı bölüm: listede işaretlenir ve sezonu açılışta seçili gelir. */
  resumeEpisode?: number | null;
  /** Açılışta gösterilecek bölüm (işaretlenmez). */
  focusEpisode?: number | null;
  /** İzlenmiş (bitirilmiş) bölüm numaraları. */
  watchedEpisodes?: number[];
  /** Bölüm kartı görseli (bu listede kullanılmaz; eski çağrılarla uyum için). */
  posterUrl?: string | null;
  posterColor?: string | null;
  /** Bölüm numarası → izleme ilerlemesi. */
  progress?: Record<number, EpisodeProgress>;
  /** Bölüm numarası → yayın tarihi (ISO). */
  airDates?: Record<number, string>;
  /** Bölüm numarası → bölüm adı. */
  episodeMedia?: Record<number, { stillUrl?: string | null; title?: string | null; overview?: string | null }>;
  /** Bölüm süresi (dk). */
  episodeMinutes?: number | null;
  /** Başlığı sayfa çiziyorsa kapatılır. */
  header?: boolean;
}

function formatAirDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

/**
 * Bölümler — tek sütun, sabit yükseklikli satırlar.
 *
 * Her satırda numara, bölüm adı ve süre durur; izlenmiş bölüm işaretlenir,
 * yarım kalan bölüm ince bir çubukla gösterilir. Arama, süzgeç ve sıralama
 * düğmeleri kaldırıldı: sezon ve sayfa aralığı yeterli.
 */
export function EpisodeGrid({
  slug,
  episodes,
  resumeEpisode = null,
  focusEpisode = null,
  watchedEpisodes = [],
  progress = {},
  airDates = {},
  episodeMedia = {},
  episodeMinutes = null,
  header = true,
}: EpisodeGridProps) {
  const groups = useMemo(() => groupEpisodesBySeason(episodes), [episodes]);
  const watched = useMemo(() => new Set(watchedEpisodes), [watchedEpisodes]);

  const anchorEpisode = resumeEpisode ?? focusEpisode;
  const initialSeason = Math.max(
    0,
    groups.findIndex((group) => anchorEpisode !== null && group.episodes.includes(anchorEpisode)),
  );
  const initialPage = (() => {
    if (anchorEpisode === null) return 0;
    const pages = groups[initialSeason]?.pages ?? [];
    const index = pages.findIndex((range) => range.episodes.includes(anchorEpisode));
    return index < 0 ? 0 : index;
  })();
  const [seasonIndex, setSeasonIndex] = useState(initialSeason);
  const [pageIndex, setPageIndex] = useState(initialPage);

  const season = groups[seasonIndex] ?? groups[0];
  const page = season?.pages[pageIndex] ?? season?.pages[0];
  const currentSeason = groups[seasonIndex];
  const watchedInSeason = currentSeason
    ? currentSeason.episodes.filter((episode) => progress[episode]?.completed ?? watched.has(episode)).length
    : 0;
  const listedEpisodes = page?.episodes ?? [];

  return (
    <section aria-label={header ? "Bölümler" : undefined}>
      {header ? (
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="screen-head">Bölümler</h2>
            {currentSeason ? (
              <p className="truncate text-xs font-medium tabular-nums text-muted-foreground">
                {watchedInSeason}/{currentSeason.episodes.length}
              </p>
            ) : null}
          </div>

          {groups.length > 0 ? (
            <label className="relative shrink-0">
              <span className="sr-only">Sezon seç</span>
              <select
                value={seasonIndex}
                onChange={(event) => {
                  setSeasonIndex(Number(event.target.value));
                  setPageIndex(0);
                }}
                className="field h-9 appearance-none bg-card pl-3 pr-8 text-[0.8125rem] font-semibold text-foreground outline-none focus-visible:border-ring"
              >
                {groups.map((group, index) => (
                  <option key={group.label} value={index} className="bg-card text-foreground">
                    {group.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-foreground/70"
                aria-hidden="true"
              />
            </label>
          ) : null}
        </header>
      ) : null}

      {episodes.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Bölüm bilgisi henüz eklenmedi.</p>
      ) : (
        <>
          {season && season.pages.length > 1 ? (
            <div className="rail mt-2 gap-1.5" aria-label="Bölüm aralığı">
              {season.pages.map((range, index) => (
                <button
                  key={range.label}
                  type="button"
                  aria-pressed={index === pageIndex}
                  onClick={() => setPageIndex(index)}
                  className="chip h-8"
                >
                  {range.label}
                </button>
              ))}
            </div>
          ) : null}

          <ol className="mt-2.5 divide-y divide-border overflow-hidden rounded-surface border bg-card shadow-surface">
            {listedEpisodes.map((episode) => {
              const isCurrent = episode === resumeEpisode && resumeEpisode !== null;
              const state = progress[episode];
              const completed = state?.completed ?? watched.has(episode);
              const percent = completed ? 100 : Math.min(99, Math.max(0, Math.round(state?.percent ?? 0)));
              const media = episodeMedia[episode];
              const title = media?.title?.trim() || null;
              const overview = media?.overview?.trim() || null;
              const still = media?.stillUrl?.trim() || null;
              const airDate = airDates[episode] ? formatAirDate(airDates[episode]) : null;
              const meta = [episodeMinutes ? `~${episodeMinutes} dk` : null, airDate].filter(Boolean).join(" · ");

              return (
                <li key={episode}>
                  <Link
                    href={`/anime/${slug}/bolum/${episode}`}
                    aria-label={`${episode}. bölüm${title ? `: ${title}` : ""} izle`}
                    aria-current={isCurrent ? "true" : undefined}
                    className={cn(
                      "press-flat flex items-start gap-3 px-2.5 py-2.5 transition-colors",
                      isCurrent ? "bg-primary/8" : "hover:bg-secondary/50",
                    )}
                  >
                    <span className="relative aspect-video w-[6.5rem] shrink-0 overflow-hidden rounded-control bg-secondary sm:w-28">
                      {still ? (
                        // eslint-disable-next-line @next/next/no-img-element -- bölüm kapağı sabit boyut
                        <img src={still} alt="" loading="lazy" className="size-full object-cover" />
                      ) : null}
                      <span
                        className={cn(
                          "absolute bottom-1 left-1 grid min-w-5 place-items-center rounded-item px-1 text-[0.625rem] font-bold tabular-nums leading-4 backdrop-blur-sm",
                          isCurrent
                            ? "bg-primary text-primary-foreground"
                            : completed
                              ? "bg-background/85 text-muted-foreground"
                              : "bg-background/85 text-foreground",
                        )}
                      >
                        {episode}
                      </span>
                      {completed ? (
                        <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" aria-hidden="true" />
                        </span>
                      ) : null}
                      {percent > 0 && !completed ? (
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-foreground/20">
                          <span className="block h-full bg-primary" style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <span className="min-w-0 flex-1 py-0.5">
                      <span
                        className={cn(
                          "line-clamp-2 text-[0.8125rem] font-semibold leading-snug",
                          completed && "text-muted-foreground",
                        )}
                      >
                        {title ?? `${episode}. Bölüm`}
                      </span>
                      {overview ? (
                        <span className="mt-0.5 line-clamp-2 block text-[0.7rem] leading-relaxed text-muted-foreground">
                          {overview}
                        </span>
                      ) : null}
                      {meta ? (
                        <span className="mt-0.5 block text-[0.65rem] text-muted-foreground/80">{meta}</span>
                      ) : null}
                    </span>

                    <span className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true">
                      {completed ? <Check className="size-4 text-primary" /> : <Play className="size-4" />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
