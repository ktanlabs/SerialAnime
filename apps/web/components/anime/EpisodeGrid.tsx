"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, Check, ChevronRight, ListVideo, Play, Search, X } from "lucide-react";
import { EPISODES_PER_SEASON, EPISODES_PER_PAGE, groupEpisodesBySeason } from "@/lib/anime/episodes";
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
  /** İzlenmiş (bitirilmiş) bölüm numaraları. */
  watchedEpisodes?: number[];
  /** Bölüm kartı görseli (afiş ya da geniş kapak). */
  posterUrl?: string | null;
  posterColor?: string | null;
  /** Bölüm numarası → izleme ilerlemesi; yoksa `watchedEpisodes` yeterlidir. */
  progress?: Record<number, EpisodeProgress>;
  /** Bölüm numarası → yayın tarihi (ISO). */
  airDates?: Record<number, string>;
  /** Bölüm numarası → kendine özgü kapak ve TMDB'den Türkçe bölüm adı/özeti. */
  episodeMedia?: Record<number, { stillUrl?: string | null; title?: string | null; overview?: string | null }>;
  /** Başlığı sayfanın editoryal bölüm başlığı çiziyorsa kapatılır (tek başlık kuralı). */
  header?: boolean;
}

function formatAirDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Bölüm akışı — akış servisi bölüm listesi.
 *
 * Her satır kendi yüzeyinde duran yatay bir sahne: solda geniş yarıçaplı 16:9
 * kapak ve alt kenarında gradyan izleme çubuğu, sağda bölüm numarası, gerçek
 * bölüm adı ve yayın bilgisi. Kaldığın bölüm vurguyla işaretlenir. Arama, sezon
 * sekmeleri ve süzgeçler korunur; hepsi istemci tarafında çalışır.
 */
export function EpisodeGrid({
  slug,
  episodes,
  resumeEpisode = null,
  watchedEpisodes = [],
  posterUrl = null,
  posterColor = null,
  progress = {},
  airDates = {},
  episodeMedia = {},
  header = true,
}: EpisodeGridProps) {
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

  const currentSeason = groups[seasonIndex];
  const watchedInSeason = currentSeason
    ? currentSeason.episodes.filter((episode) => progress[episode]?.completed ?? watched.has(episode)).length
    : 0;

  // Uzun sezonlarda "hangi bölümde kalmıştım?" sorusunu yazarak yanıtlamak için:
  // arama, izlenmeyenler ve sıralama aynı çubukta, sayfa yenilenmeden çalışır.
  const [query, setQuery] = useState("");
  const [unwatchedOnly, setUnwatchedOnly] = useState(false);
  const [newestFirst, setNewestFirst] = useState(false);
  const isFiltering = query.trim().length > 0 || unwatchedOnly || newestFirst;

  const filteredEpisodes = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("tr");
    const rows = (currentSeason?.episodes ?? []).filter((episode) => {
      const done = progress[episode]?.completed ?? watched.has(episode);
      if (unwatchedOnly && done) return false;
      if (!needle) return true;
      const title = episodeMedia[episode]?.title?.toLocaleLowerCase("tr") ?? "";
      return String(episode).includes(needle) || title.includes(needle);
    });
    if (newestFirst) rows.reverse();
    return rows;
  }, [currentSeason, query, unwatchedOnly, newestFirst, progress, watched, episodeMedia]);
  const listedEpisodes = isFiltering ? filteredEpisodes : (page?.episodes ?? []);

  return (
    <section aria-label={header ? "Bölümler" : undefined} className="mt-2">
      {header ? (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-3">
          <h2 className="text-[1.3rem] font-black tracking-[-0.04em] sm:text-[1.6rem]">Bölümler</h2>
          {episodes.length > 0 ? (
            <p className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted-foreground">
              <ListVideo className="size-3.5" aria-hidden="true" />
              {episodes.length} bölüm · {groups.length} sezon
            </p>
          ) : null}
          {resumeEpisode !== null ? (
            <Link
              href={`/anime/${slug}/bolum/${resumeEpisode}`}
              className="press ml-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              <Play className="size-3 fill-current" aria-hidden="true" />
              {resumeEpisode}. bölümden devam et
            </Link>
          ) : null}
        </header>
      ) : null}

      {episodes.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">Bölüm bilgisi henüz eklenmedi.</p>
      ) : (
        <>
          {groups.length > 1 ? (
            <div role="tablist" aria-label="Sezonlar" className="rail gap-1.5 pb-1">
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
                  className="chip"
                >
                  {group.label}
                  <span className="text-[0.8125rem] tabular-nums opacity-70">{group.episodes.length}</span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {season && season.pages.length > 1 ? (
              <div className="rail gap-1.5" aria-label="Bölüm aralığı">
                {season.pages.map((range, index) => (
                  <button
                    key={range.label}
                    type="button"
                    aria-pressed={index === pageIndex}
                    onClick={() => setPageIndex(index)}
                    className="chip"
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}
            {watchedInSeason > 0 ? (
              <p className="text-[0.8125rem] font-semibold tabular-nums text-muted-foreground">
                <span className="text-primary">{watchedInSeason}</span> / {currentSeason?.episodes.length} bölüm izlendi
              </p>
            ) : null}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative min-w-0 flex-1 sm:max-w-xs">
              <span className="sr-only">Bölüm ara</span>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Bölüm no veya adı"
                className="h-11 w-full rounded-full border border-foreground/10 bg-foreground/5 pl-10 pr-10 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Bölüm aramasını temizle"
                  className="press absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </label>

            <div className="rail -mx-4 gap-1.5 px-4 sm:mx-0 sm:px-0">
              <button
                type="button"
                onClick={() => setUnwatchedOnly((current) => !current)}
                aria-pressed={unwatchedOnly}
                className="chip"
              >
                İzlenmeyenler
              </button>

              <button
                type="button"
                onClick={() => setNewestFirst((current) => !current)}
                aria-pressed={newestFirst}
                className="chip"
              >
                <ArrowDownWideNarrow className="size-4" aria-hidden="true" />
                {newestFirst ? "Yeni → eski" : "Eski → yeni"}
              </button>

              {isFiltering ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setUnwatchedOnly(false);
                    setNewestFirst(false);
                  }}
                  className="press inline-flex h-11 shrink-0 items-center rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Sıfırla
                </button>
              ) : null}
            </div>
          </div>

          {listedEpisodes.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-foreground/5 px-3 py-8 text-center text-sm text-muted-foreground">
              Bu süzgeçle eşleşen bölüm yok. Arama terimini kısalt ya da sıfırla.
            </p>
          ) : null}

          <ol className="mt-3 flex flex-col gap-2">
            {listedEpisodes.map((episode) => {
              const isCurrent = episode === resumeEpisode;
              const state = progress[episode];
              const completed = state?.completed ?? watched.has(episode);
              const percent = completed ? 100 : Math.min(99, Math.max(0, Math.round(state?.percent ?? 0)));
              const airDate = airDates[episode] ? formatAirDate(airDates[episode]) : null;
              const media = episodeMedia[episode];
              const stillUrl = media?.stillUrl ?? null;
              const mediaTitle = media?.title?.trim() || null;
              const mediaOverview = media?.overview?.replace(/\s+/g, " ").trim() || null;

              return (
                <li key={episode}>
                  <Link
                    href={`/anime/${slug}/bolum/${episode}`}
                    aria-label={`${episode}. bölüm${mediaTitle ? `: ${mediaTitle}` : ""} izle${isCurrent ? " (kaldığın bölüm)" : completed ? " (izlendi)" : ""}`}
                    title={mediaOverview ?? undefined}
                    aria-current={isCurrent ? "true" : undefined}
                    className={cn(
                      "press group flex items-start gap-3 rounded-2xl p-2.5 ring-1 transition-[background-color,box-shadow] sm:items-center sm:gap-4 sm:p-3",
                      isCurrent
                        ? "bg-primary/8 ring-primary/30"
                        : "bg-foreground/5 ring-transparent hover:bg-foreground/10 hover:ring-foreground/10",
                    )}
                  >
                    <span
                      className="relative block aspect-video w-[42%] max-w-[10.5rem] shrink-0 overflow-hidden rounded-xl bg-muted sm:w-44"
                      style={posterColor && !stillUrl ? { backgroundColor: posterColor } : undefined}
                    >
                      {(stillUrl ?? posterUrl) ? (
                        <Image
                          src={(stillUrl ?? posterUrl) as string}
                          alt=""
                          fill
                          unoptimized
                          sizes="(min-width: 640px) 176px, 42vw"
                          className="object-cover object-[center_30%] transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                        />
                      ) : null}
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        <span className="grid size-10 place-items-center rounded-full bg-white/95 text-black shadow-lg">
                          <Play className="size-3.5 translate-x-px fill-current" />
                        </span>
                      </span>
                      {completed ? (
                        <span
                          className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow"
                          aria-hidden="true"
                        >
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      ) : null}
                      {percent > 0 && !completed ? (
                        <span className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/30" aria-hidden="true">
                          <span className="aurora-bg block h-full" style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[0.75rem] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">
                          Bölüm {episode}
                        </span>
                        {isCurrent ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[0.75rem] font-extrabold uppercase tracking-wide text-primary-foreground">
                            Kaldığın yer
                          </span>
                        ) : completed ? (
                          <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[0.75rem] font-extrabold uppercase tracking-wide text-muted-foreground">
                            İzlendi
                          </span>
                        ) : null}
                      </span>

                      <span className="line-clamp-1 text-[0.95rem] font-bold tracking-[-0.02em]">
                        {mediaTitle ?? `${episode}. Bölüm`}
                      </span>

                      {mediaOverview ? (
                        <span className="line-clamp-2 text-[0.875rem] leading-relaxed text-muted-foreground">
                          {mediaOverview}
                        </span>
                      ) : null}

                      <span className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] font-medium text-muted-foreground">
                        {percent > 0 && !completed ? (
                          <span className="font-bold text-primary">%{percent} izlendi</span>
                        ) : null}
                        {airDate ? <span>{airDate}</span> : null}
                        {!airDate && percent <= 0 && !completed ? <span>Henüz izlenmedi</span> : null}
                      </span>
                    </span>

                    <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-foreground/5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-foreground sm:mt-0">
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>

          {episodes.length > EPISODES_PER_SEASON ? (
            <p className="mt-2.5 text-[0.8125rem] text-muted-foreground">
              Sezonlar 13 bölümlük yayın bloklarına göre ayrılır; her görünümde en fazla {EPISODES_PER_PAGE} bölüm listelenir.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
