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
  posterUrl = null,
  posterColor = null,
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

          {/* Bölümler tek satırda sağa kayar: sayfa uzamaz, kartlar kapakla taranır. */}
          <ol className="rail mt-2.5 gap-2 pb-1" aria-label="Bölüm listesi">
            {listedEpisodes.map((episode) => {
              const isCurrent = episode === resumeEpisode && resumeEpisode !== null;
              const state = progress[episode];
              const completed = state?.completed ?? watched.has(episode);
              const percent = completed ? 100 : Math.min(99, Math.max(0, Math.round(state?.percent ?? 0)));
              const media = episodeMedia[episode];
              const title = media?.title?.trim() || null;
              const still = media?.stillUrl?.trim() || null;
              const cover = still ?? posterUrl ?? null;
              const airDate = airDates[episode] ? formatAirDate(airDates[episode]) : null;
              const meta = [episodeMinutes ? `~${episodeMinutes} dk` : null, airDate].filter(Boolean).join(" · ");

              return (
                <li key={episode} className="w-[10.5rem] shrink-0 sm:w-[13rem]">
                  <Link
                    href={`/anime/${slug}/bolum/${episode}`}
                    aria-label={`${episode}. bölüm${title ? `: ${title}` : ""} izle`}
                    aria-current={isCurrent ? "true" : undefined}
                    className="press group block"
                  >
                    <span
                      className={cn(
                        "relative block aspect-video overflow-hidden rounded-control border bg-secondary",
                        isCurrent ? "border-primary ring-1 ring-primary/35" : "border-border/80",
                      )}
                      style={!cover && posterColor ? { backgroundColor: posterColor } : undefined}
                    >
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element -- bölüm kapağı sabit boyut
                        <img
                          src={cover}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className={cn(
                            "size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]",
                            !still && "opacity-75",
                          )}
                        />
                      ) : (
                        <span className="grid size-full place-items-center text-lg font-bold text-muted-foreground">
                          {episode}
                        </span>
                      )}

                      <span aria-hidden="true" className="cinema-scrim-card pointer-events-none absolute inset-0" />

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                      >
                        <span className="grid size-9 place-items-center rounded-full bg-white/90 text-black shadow-md">
                          <Play className="size-3.5 translate-x-px fill-current" />
                        </span>
                      </span>

                      <span className="absolute bottom-1.5 left-2 text-[0.72rem] font-bold tabular-nums text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
                        {episode}. blm
                      </span>

                      {completed ? (
                        <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" aria-hidden="true" />
                        </span>
                      ) : isCurrent ? (
                        <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                          <Play className="size-2.5 fill-current" aria-hidden="true" />
                        </span>
                      ) : null}

                      {percent > 0 && !completed ? (
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-foreground/25">
                          <span className="block h-full bg-primary" style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <span
                      className={cn(
                        "mt-1.5 line-clamp-2 block text-[0.75rem] font-semibold leading-snug",
                        completed ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {title ?? `${episode}. Bölüm`}
                    </span>
                    {meta ? (
                      <span className="mt-0.5 block text-[0.66rem] text-muted-foreground">{meta}</span>
                    ) : null}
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
