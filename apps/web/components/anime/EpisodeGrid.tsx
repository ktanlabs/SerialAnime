"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, Check, ChevronDown, Play, Search, X } from "lucide-react";
import { EPISODES_PER_BLOCK, EPISODES_PER_PAGE, groupEpisodesBySeason } from "@/lib/anime/episodes";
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
  /**
   * Açılışta gösterilecek bölüm (işaretlenmez). İzleme sayfası "şu an oynayan bölüm"ün
   * bulunduğu aralığı açar; bu bir konum tercihidir, "kaldığın yer" iddiası değildir.
   */
  focusEpisode?: number | null;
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
  /** Bölüm süresi (dk): kartın sağ alt köşesindeki süre rozetini besler. */
  episodeMinutes?: number | null;
  /** Başlığı sayfanın editoryal bölüm başlığı çiziyorsa kapatılır (tek başlık kuralı). */
  header?: boolean;
}

function formatAirDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Bölüm akışı — ekran görüntüsündeki yatay kart rafı.
 *
 * Başlık solda, yanında sezon seçici kapsül. Kartlar yatay kayar: 16:9 kapak,
 * üstünde bölüm rozeti, sağ altında süre; altında bölüm adı ve iki satır özet.
 * Arama, sezon seçimi, sayfa aralıkları, izlenmeyenler ve sıralama korunur —
 * hepsi istemci tarafında çalışır, sayfa yenilenmez.
 */
export function EpisodeGrid({
  slug,
  episodes,
  resumeEpisode = null,
  focusEpisode = null,
  watchedEpisodes = [],
  posterUrl = null,
  posterColor = null,
  progress = {},
  airDates = {},
  episodeMedia = {},
  episodeMinutes = null,
  header = true,
}: EpisodeGridProps) {
  const groups = useMemo(() => groupEpisodesBySeason(episodes), [episodes]);
  const watched = useMemo(() => new Set(watchedEpisodes), [watchedEpisodes]);

  // Açılış konumu: önce yarım kalan bölüm, yoksa odaklanılan bölüm. Geri kalanında ilk aralık.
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
    <section aria-label={header ? "Bölümler" : undefined}>
      {header ? (
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h2 className="text-[1.25rem] font-bold tracking-[-0.03em]">Bölümler</h2>
            {currentSeason ? (
              <p className="truncate text-[0.75rem] font-medium tabular-nums text-foreground/55">
                {watchedInSeason}/{currentSeason.episodes.length} izlendi
              </p>
            ) : null}
          </div>

          {groups.length > 0 ? (
            <label className="relative shrink-0">
              <span className="sr-only">Bölüm aralığı seç</span>
              <select
                value={seasonIndex}
                onChange={(event) => {
                  setSeasonIndex(Number(event.target.value));
                  setPageIndex(0);
                }}
                className="h-10 appearance-none rounded-full border border-foreground/15 bg-foreground/[0.06] pl-4 pr-9 text-[0.8125rem] font-semibold text-foreground outline-none backdrop-blur-md focus-visible:border-ring"
              >
                {groups.map((group, index) => (
                  <option key={group.label} value={index} className="bg-card text-foreground">
                    {group.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-foreground/70"
                aria-hidden="true"
              />
            </label>
          ) : null}
        </header>
      ) : null}

      {episodes.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Bölüm bilgisi henüz eklenmedi.</p>
      ) : (
        <>
          {season && season.pages.length > 1 ? (
            <div className="rail mt-2.5 gap-1.5" aria-label="Bölüm aralığı">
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
          ) : null}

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
                className="h-11 w-full rounded-full border border-foreground/12 bg-foreground/5 pl-10 pr-10 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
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

            <div className="rail gap-1.5">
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
            <p className="mt-3 glass-card px-3 py-8 text-center text-sm text-muted-foreground">
              Bu süzgeçle eşleşen bölüm yok. Arama terimini kısalt ya da sıfırla.
            </p>
          ) : null}

          <ol className="rail -mx-4 mt-3 gap-3 px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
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
                <li key={episode} className="w-[16.5rem] shrink-0 sm:w-[18rem]">
                  <Link
                    href={`/anime/${slug}/bolum/${episode}`}
                    aria-label={`${episode}. bölüm${mediaTitle ? `: ${mediaTitle}` : ""} izle${isCurrent ? " (kaldığın bölüm)" : completed ? " (izlendi)" : ""}`}
                    title={mediaOverview ?? undefined}
                    aria-current={isCurrent ? "true" : undefined}
                    className={cn(
                      "group block overflow-hidden rounded-[1.15rem] border p-2.5 transition-colors",
                      isCurrent
                        ? "border-foreground/25 bg-foreground/10"
                        : "border-foreground/10 bg-foreground/[0.045] hover:border-foreground/20 hover:bg-foreground/[0.08]",
                    )}
                  >
                    <span
                      className="relative block aspect-video overflow-hidden rounded-[0.9rem] bg-muted"
                      style={posterColor && !stillUrl ? { backgroundColor: posterColor } : undefined}
                    >
                      {(stillUrl ?? posterUrl) ? (
                        <Image
                          src={(stillUrl ?? posterUrl) as string}
                          alt=""
                          fill
                          unoptimized
                          sizes="(min-width: 640px) 288px, 264px"
                          className="object-cover object-[center_30%] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      ) : null}

                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.5)_0%,transparent_42%)]"
                      />

                      <span className="absolute left-2 top-2 inline-flex h-6 items-center rounded-[0.35rem] bg-black/65 px-2 text-[0.6875rem] font-black tabular-nums text-white backdrop-blur-sm">
                        B{episode}
                      </span>

                      {episodeMinutes ? (
                        <span className="absolute bottom-2 right-2 rounded-[0.35rem] bg-black/70 px-1.5 py-0.5 text-[0.6875rem] font-bold text-white backdrop-blur-sm">
                          {episodeMinutes}dk
                        </span>
                      ) : null}

                      {completed ? (
                        <span
                          className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-white text-black shadow"
                          aria-hidden="true"
                        >
                          <Check className="size-3.5" strokeWidth={3} />
                        </span>
                      ) : null}

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        <span className="grid size-11 place-items-center rounded-full bg-white/95 text-black shadow-lg">
                          <Play className="size-4 translate-x-px fill-current" />
                        </span>
                      </span>

                      {percent > 0 && !completed ? (
                        <span className="absolute inset-x-0 bottom-0 block h-[3px] bg-white/30" aria-hidden="true">
                          <span className="block h-full bg-white" style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <span className="block px-1 pb-1 pt-2.5">
                      {isCurrent ? (
                        <span className="mb-1 inline-flex h-5 items-center rounded-full bg-foreground px-2 text-[0.625rem] font-bold uppercase tracking-wide text-background">
                          Kaldığın yer
                        </span>
                      ) : null}
                      <span className="line-clamp-1 text-[0.9375rem] font-bold tracking-[-0.02em]">
                        {episode}. {mediaTitle ?? "Bölüm"}
                      </span>
                      <span className="mt-1 line-clamp-2 min-h-[2.6em] text-[0.8125rem] leading-relaxed text-foreground/60">
                        {mediaOverview ?? (airDate ? `${airDate} yayınlandı.` : "Bu bölüm için açıklama henüz eklenmedi.")}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2 text-[0.6875rem] font-medium text-foreground/45">
                        <span>{completed ? "İzlendi" : percent > 0 ? `%${percent} izlendi` : "İzlenmedi"}</span>
                        {airDate ? (
                          <>
                            <span aria-hidden="true" className="size-1 rounded-full bg-current" />
                            <span>{airDate}</span>
                          </>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>

          {episodes.length > EPISODES_PER_BLOCK ? (
            <p className="mt-2.5 text-[0.75rem] leading-relaxed text-foreground/45">
              Bölümler {EPISODES_PER_BLOCK}&apos;lük yayın bloklarına göre gruplanır; her görünümde en fazla{" "}
              {EPISODES_PER_PAGE} bölüm listelenir.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
