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
 * Bölüm listesi: sezon sekmeleri → alt alta bölüm kartları.
 *
 * Her kartta kapak görseli, bölüm numarası, izlenme durumu ve yarım kalan bölümlerde
 * ilerleme çubuğu bulunur. Katalogda bölüm başına ad/açıklama tutulmadığı için ikincil
 * satırda uydurma metin yerine gerçek veri (yayın tarihi, kaldığın yer) gösterilir.
 * Tek ekranda en fazla 30 bölüm listelenir; sezon bilgisi olmadığı için 13'lük yayın
 * blokları kullanılır.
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

  //
  // Bölüm tarayıcısı: uzun sezonlarda "hangi bölümde kalmıştım?" sorusunu aramak
  // yerine yazarak yanıtlamak için. Sıralama ve "izlenmeyenler" süzgeci aynı
  // çubukta durur; hepsi istemci tarafında, sayfa yenilenmeden çalışır.
  //
  const [query, setQuery] = useState("");
  const [unwatchedOnly, setUnwatchedOnly] = useState(false);
  const [newestFirst, setNewestFirst] = useState(false);
  const isFiltering = query.trim().length > 0 || unwatchedOnly || newestFirst;

  const filteredEpisodes = useMemo(() => {
    const episodes = currentSeason?.episodes ?? [];
    const needle = query.trim().toLocaleLowerCase("tr");
    const rows = episodes.filter((episode) => {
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
    <section aria-label={header ? "Bölümler" : undefined} className="overflow-hidden rounded-xl bg-card">
      {header ? (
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
              className="press ml-auto inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-primary"
            >
              <Play className="size-3 fill-current" aria-hidden="true" />
              {resumeEpisode}. bölümden devam et
            </Link>
          ) : null}
        </header>
      ) : null}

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
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors",
                    index === seasonIndex
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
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

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {season && season.pages.length > 1 ? (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Bölüm aralığı">
                {season.pages.map((range, index) => (
                  <button
                    key={range.label}
                    type="button"
                    aria-pressed={index === pageIndex}
                    onClick={() => setPageIndex(index)}
                    className={cn(
                      "h-8 rounded-md px-3 text-xs font-bold tabular-nums transition-colors",
                      index === pageIndex
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}
            {watchedInSeason > 0 ? (
              <p className="text-[0.7rem] font-semibold text-muted-foreground">
                <span className="text-primary">{watchedInSeason}</span> / {currentSeason?.episodes.length} bölüm izlendi
              </p>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="relative min-w-0 flex-1 sm:max-w-xs">
              <span className="sr-only">Bölüm ara</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Bölüm no veya adı"
                className="h-10 w-full rounded-lg bg-muted/50 pl-9 pr-9 text-base ring-1 ring-foreground/10 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Bölüm aramasını temizle"
                  className="press absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </label>

            <button
              type="button"
              onClick={() => setUnwatchedOnly((current) => !current)}
              aria-pressed={unwatchedOnly}
              className={cn(
                "press inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ring-1 transition-colors",
                unwatchedOnly
                  ? "bg-primary/10 text-primary ring-primary/25"
                  : "bg-card text-muted-foreground ring-foreground/10 hover:text-foreground",
              )}
            >
              İzlenmeyenler
            </button>

            <button
              type="button"
              onClick={() => setNewestFirst((current) => !current)}
              aria-pressed={newestFirst}
              className={cn(
                "press inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ring-1 transition-colors",
                newestFirst
                  ? "bg-primary/10 text-primary ring-primary/25"
                  : "bg-card text-muted-foreground ring-foreground/10 hover:text-foreground",
              )}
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
                className="press inline-flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Sıfırla
              </button>
            ) : null}
          </div>

          {listedEpisodes.length === 0 ? (
            <p className="mt-3 rounded-lg bg-muted/40 px-3 py-6 text-center text-sm text-muted-foreground">
              Bu süzgeçle eşleşen bölüm yok. Arama terimini kısalt ya da sıfırla.
            </p>
          ) : null}

          <ol className="mt-2 flex flex-col gap-1.5">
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
                      "press group flex items-center gap-3 rounded-lg p-2 transition-colors",
                      isCurrent ? "bg-accent-soft/50" : "hover:bg-muted/40",
                    )}
                  >
                    <span
                      className="relative block aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:w-32 lg:w-36"
                      style={posterColor && !stillUrl ? { backgroundColor: posterColor } : undefined}
                    >
                      {(stillUrl ?? posterUrl) ? (
                        <Image
                          src={(stillUrl ?? posterUrl) as string}
                          alt=""
                          fill
                          unoptimized
                          sizes="112px"
                          className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : null}
                      <span
                        className="absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100"
                        aria-hidden="true"
                      >
                        <span className="grid size-8 place-items-center rounded-full bg-white/95 text-black shadow">
                          <Play className="size-3.5 translate-x-px fill-current" />
                        </span>
                      </span>
                      {completed ? (
                        <span
                          className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow"
                          aria-hidden="true"
                        >
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      ) : null}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[0.9rem] font-semibold tabular-nums">
                          {episode}. Bölüm
                          {mediaTitle ? <span className="ml-1.5 font-medium text-muted-foreground">· {mediaTitle}</span> : null}
                        </span>
                        {isCurrent ? (
                          <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-primary">
                            Kaldığın yer
                          </span>
                        ) : completed ? (
                          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-muted-foreground">
                            İzlendi
                          </span>
                        ) : null}
                      </span>

                      {/* Bölüm açıklaması: varsa iki satıra kadar, yoksa satır hiç çizilmez. */}
                      {mediaOverview ? (
                        <span className="line-clamp-1 text-[0.78rem] leading-relaxed text-muted-foreground sm:line-clamp-2">
                          {mediaOverview}
                        </span>
                      ) : null}

                      <span className="flex flex-wrap items-center gap-x-2 text-[0.7rem] text-muted-foreground">
                        {isCurrent && percent > 0 && !completed ? (
                          <span className="font-semibold text-primary">%{percent} izlendi · kaldığın yer</span>
                        ) : percent > 0 && !completed ? (
                          <span className="font-semibold text-primary">%{percent} izlendi</span>
                        ) : null}
                        {airDate ? <span>Yayın: {airDate}</span> : null}
                        {!airDate && percent <= 0 && !completed ? <span>Henüz izlenmedi</span> : null}
                      </span>

                      {percent > 0 && !completed ? (
                        <span
                          className="mt-0.5 block h-1 w-full max-w-56 overflow-hidden rounded-full bg-secondary"
                          aria-hidden="true"
                        >
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ol>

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
