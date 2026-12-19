import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronRight, Play } from "lucide-react";
import { and, db, desc, eq, schema } from "@serialanime/db";
import {
  EMPTY_LIBRARY_ENTRY,
  FORMAT_LABELS,
  GENRE_LABELS,
  SEASON_LABELS,
  STATUS_LABELS,
  ageLabel,
  canViewItem,
  isSafeYouTubeId,
  labelOf,
  listEpisodeNumbers,
  parseAnimeSlugId,
} from "@serialanime/shared";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { AnimeActions } from "@/components/anime/AnimeActions";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { AnimeStickyActions } from "@/components/anime/AnimeStickyActions";
import { AnimeReviews } from "@/components/anime/AnimeReviews";
import { BackButton } from "@/components/anime/BackButton";
import { ExpandableText } from "@/components/anime/ExpandableText";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { DetailSectionNav } from "@/components/anime/DetailSectionNav";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { ShareButton } from "@/components/anime/ShareButton";
import { TrailerFacade } from "@/components/anime/TrailerFacade";
import { RailScroller } from "@/components/ui/RailScroller";
import { findAnimeByAnilistId, listSimilar } from "@/lib/catalog/catalog";
import { getCommunityStats, getLibraryEntry } from "@/lib/library/library";
import { getEpisodeMediaQuick } from "@/lib/tmdb/episode-media";
import { getTitleArtwork } from "@/lib/tmdb/artwork";
import { SITE_NAME } from "@/lib/core/site";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadAnime(slug: string) {
  const id = parseAnimeSlugId(slug);
  if (id === null) return null;
  try {
    return await findAnimeByAnilistId(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const anime = await loadAnime(slug);
  if (!anime) return { title: "Anime bulunamadı", robots: { index: false, follow: false } };

  // 18+ kayıtlarda başlık/özet/görsel meta verisine KONMAZ (yetkisiz izleyiciye sızmasın) ve dizine girmez.
  if (anime.isAdult) {
    return { title: "Yaş kısıtlı içerik", robots: { index: false, follow: false } };
  }

  const description =
    (anime.synopsisTr ?? anime.synopsis)?.replace(/\s+/g, " ").slice(0, 160) ??
    `${anime.displayTitle} — ${SITE_NAME}`;
  return {
    title: anime.displayTitle,
    description,
    alternates: { canonical: `/anime/${anime.slug}` },
    openGraph: {
      type: "video.tv_show",
      title: anime.displayTitle,
      description,
      url: `/anime/${anime.slug}`,
    },
    twitter: { card: "summary_large_image", title: anime.displayTitle, description },
  };
}

/** "2024-04-06" → "6 Nisan 2024". */
function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Künye grubu: etiket üstte, değer altında; Unbound'ın düz yüzeyi. */
function DetailCard({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <section className="rounded-surface border bg-card p-4 shadow-surface">
      <dl className="flex flex-col gap-3.5">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="detail-label">{row.label}</dt>
            <dd className="detail-value mt-0.5">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function AnimePage({ params }: PageProps) {
  const { slug } = await params;
  const anime = await loadAnime(slug);
  if (!anime) notFound();

  const sessionUser = await getSessionUser();
  const viewer = sessionUser?.viewer ?? null;
  if (!canViewItem(viewer, { isAdult: anime.isAdult })) {
    return <AgeRestricted signedIn={viewer !== null} />;
  }

  // Başlık değiştiyse eski adresler kalıcı olarak güncel adrese yönlenir.
  if (anime.slug !== slug) permanentRedirect(`/anime/${anime.slug}`);

  const similar = await listSimilar(viewer, { id: anime.id, genres: anime.genres }, 12).catch(() => []);

  // Etkileşim verisi alınamazsa sayfa yine açılır (boş/varsayılan değerlerle).
  const [entry, community, lastWatched, progressRows, airings, episodeMediaResult] = await Promise.all([
    sessionUser ? getLibraryEntry(sessionUser.id, anime.id).catch(() => null) : Promise.resolve(null),
    getCommunityStats(anime.id).catch(() => ({ ratingAverage: null, ratingCount: 0, likeCount: 0, saveCount: 0 })),
    sessionUser
      ? db
          .select({
            episodeNumber: schema.watchProgress.episodeNumber,
            positionSec: schema.watchProgress.positionSec,
            completed: schema.watchProgress.completed,
          })
          .from(schema.watchProgress)
          .where(and(eq(schema.watchProgress.userId, sessionUser.id), eq(schema.watchProgress.animeId, anime.id)))
          .orderBy(desc(schema.watchProgress.updatedAt))
          .limit(1)
          .then((rows) => rows[0] ?? null)
          .catch(() => null)
      : Promise.resolve(null),
    // Bölüm kartları: bitirilmiş bölümler işaretlenir, yarım kalanlar ilerleme çubuğu alır.
    sessionUser
      ? db
          .select({
            episodeNumber: schema.watchProgress.episodeNumber,
            positionSec: schema.watchProgress.positionSec,
            durationSec: schema.watchProgress.durationSec,
            completed: schema.watchProgress.completed,
          })
          .from(schema.watchProgress)
          .where(and(eq(schema.watchProgress.userId, sessionUser.id), eq(schema.watchProgress.animeId, anime.id)))
          .catch(() => [])
      : Promise.resolve([]),
    // Bölüm kartlarında gerçek yayın tarihi; katalogda yoksa satır boş kalır.
    db
      .select({ episode: schema.airingSchedule.episode, airingAt: schema.airingSchedule.airingAt })
      .from(schema.airingSchedule)
      .where(eq(schema.airingSchedule.animeId, anime.id))
      .orderBy(schema.airingSchedule.episode)
      .catch(() => []),
    // Bölüm kartları için kendine özgü kapak + Türkçe bölüm adı (TMDB, önbelleğe alınır).
    getEpisodeMediaQuick({
      id: anime.id,
      displayTitle: anime.displayTitle,
      titleEnglish: anime.titleEnglish,
      titleRomaji: anime.titleRomaji,
      titleNative: anime.titleNative,
      seasonYear: anime.seasonYear,
      episodes: anime.episodes,
    }).catch(() => null),
  ]);

  const episodeMedia = episodeMediaResult?.entries ?? {};

  const completedEpisodes = progressRows.filter((row) => row.completed).map((row) => row.episodeNumber);
  const progressByEpisode: Record<number, { percent: number; completed: boolean }> = {};
  for (const row of progressRows) {
    const percent = row.durationSec > 0 ? Math.round((row.positionSec / row.durationSec) * 100) : 0;
    progressByEpisode[row.episodeNumber] = { percent, completed: row.completed };
  }
  const airDatesByEpisode: Record<number, string> = {};
  for (const row of airings) {
    if (airDatesByEpisode[row.episode] === undefined) airDatesByEpisode[row.episode] = row.airingAt.toISOString();
  }

  const episodeNumbers = listEpisodeNumbers(anime.episodes, anime.nextEpisode);
  // Bölüm listesi bilinmiyorsa (boşsa) her numara geçerli sayılır; doluysa listede olmalı.
  const hasEpisode = (episode: number) => episodeNumbers.length === 0 || episodeNumbers.includes(episode);
  // Son bölüm yarıda kaldıysa o saniyeden, bitirildiyse sıradaki bölümden devam edilir.
  const resumeAt = (() => {
    if (!lastWatched) return null;
    if (!lastWatched.completed) {
      if (lastWatched.positionSec < 5 || !hasEpisode(lastWatched.episodeNumber)) return null;
      return { episodeNumber: lastWatched.episodeNumber, positionSec: lastWatched.positionSec };
    }
    const nextEpisode = lastWatched.episodeNumber + 1;
    if (!hasEpisode(nextEpisode)) return null;
    return { episodeNumber: nextEpisode, positionSec: null };
  })();

  const firstEpisode = episodeNumbers[0] ?? 1;
  const watchTarget = resumeAt ?? { episodeNumber: firstEpisode, positionSec: null };
  const isResume = resumeAt !== null;
  const format = labelOf(FORMAT_LABELS, anime.format);
  const status = labelOf(STATUS_LABELS, anime.status);
  const season = labelOf(SEASON_LABELS, anime.season);
  const age = ageLabel({ isAdult: anime.isAdult, malRatingCode: anime.malRatingCode });
  const mainStudios = anime.studios.filter((studio) => studio.isMain);
  const studioNames = (mainStudios.length > 0 ? mainStudios : anime.studios).map((studio) => studio.name);
  const trailerId = anime.trailerSite === "youtube" && isSafeYouTubeId(anime.trailerId) ? anime.trailerId : null;
  // Vitrin görseli: geniş afiş varsa o, yoksa poster büyütülerek kullanılır.
  const backdrop = anime.bannerUrl ?? anime.coverUrl;
  const startDate = formatDate(anime.startDate);
  const endDate = formatDate(anime.endDate);
  // Türkçe özet sırası: veritabanındaki çeviri → TMDB Türkçe özeti → AniList İngilizcesi.
  const turkishSynopsis = anime.synopsisTr?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;
  const originalSynopsis = anime.synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() ?? null;
  // Ekran başlığı yazı yerine yapımın logosudur; TMDB anahtarı yoksa başlığa düşer.
  const artwork = await getTitleArtwork({
    title: anime.titleEnglish ?? anime.displayTitle,
    year: anime.seasonYear ?? (anime.startDate ? Number(anime.startDate.slice(0, 4)) : null),
    kind: anime.format === "MOVIE" ? "movie" : "tv",
  }).catch(() => null);
  const tmdbSynopsis = artwork?.overviewTr ?? null;
  const cleanSynopsis = turkishSynopsis ?? tmdbSynopsis ?? originalSynopsis;

  const genreLabels = anime.genres.map((genre) => labelOf(GENRE_LABELS, genre));

  // Sayfa içi gezinme: yalnızca gerçekten çizilen bölümler listelenir.
  const sectionNav = [
    { id: "bolumler", label: "Bölümler" },
    { id: "elestiriler", label: "Eleştiriler" },
    { id: "yorumlar", label: "Yorumlar" },
    { id: "kunye", label: "Detaylar" },
    ...(trailerId ? [{ id: "fragman", label: "Fragman" }] : []),
  ];
  const year = anime.seasonYear ?? (anime.startDate ? Number(anime.startDate.slice(0, 4)) : null);

  // Bilgi kartındaki ikinci satır: yıl · bölüm · durum · türler.
  const infoMeta = [
    year ? String(year) : null,
    anime.episodes ? `${anime.episodes} bölüm` : null,
    status,
    genreLabels.join(", "),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  const anilistScore = anime.averageScore ? (anime.averageScore / 10).toFixed(1) : null;

  // Künye panelleri: ekran görüntüsündeki gibi kısa, taranabilir gruplar.
  const detailCards = [
    [
      genreLabels.length > 0 ? { label: "Türler", value: genreLabels.join(", ") } : null,
      startDate ? { label: "Yayın", value: startDate } : null,
      status ? { label: "Durum", value: status } : null,
    ],
    [
      studioNames.length > 0 ? { label: "Stüdyo", value: studioNames.join(", ") } : null,
      endDate ? { label: "Bitiş", value: endDate } : null,
      age ? { label: "Yaş sınıfı", value: age } : null,
    ],
    [
      season && year ? { label: "Sezon", value: `${season} ${year}` } : null,
      anime.episodes ? { label: "Bölüm", value: `${anime.episodes} bölüm` } : null,
      anime.durationMin ? { label: "Süre", value: `Bölüm başına ${anime.durationMin} dk` } : null,
    ],
  ]
    .map((rows) => rows.filter((row): row is { label: string; value: string } => row !== null))
    .filter((rows) => rows.length > 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": anime.format === "MOVIE" ? "Movie" : "TVSeries",
    name: anime.displayTitle,
    description: anime.synopsis?.slice(0, 300),
    image: anime.coverUrl ?? undefined,
    genre: anime.genres,
    numberOfEpisodes: anime.episodes ?? undefined,
    productionCompany: studioNames.map((name) => ({ "@type": "Organization", name })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        // "<" kaçışlanır: JSON içindeki metin </script> ile betikten çıkamaz.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <article className="pb-28 sm:pb-16">
        <div className="relative overflow-hidden border-b border-border/60">
          {backdrop ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <Image
                src={backdrop}
                alt=""
                fill
                priority
                unoptimized
                referrerPolicy="no-referrer"
                sizes="100vw"
                className="object-cover object-[center_20%] opacity-40 blur-[2px] scale-105"
              />
              <span className="cinema-detail-fade absolute inset-0" />
            </div>
          ) : null}

          <div className="page-frame relative z-10 pb-8 pt-5 sm:pb-10 sm:pt-7">
            <div className="grid gap-6 md:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-9 md:tv:grid-cols-[16rem_minmax(0,1fr)] md:tv:gap-10">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-surface bg-card shadow-float md:aspect-[2/3]">
                {anime.coverUrl ?? backdrop ? (
                  <Image
                    src={(anime.coverUrl ?? backdrop) as string}
                    alt=""
                    fill
                    priority
                    unoptimized
                    referrerPolicy="no-referrer"
                    sizes="(min-width: 1024px) 220px, 180px"
                    className="object-cover"
                  />
                ) : null}

                <BackButton />
              </div>

              <div className="min-w-0 md:self-end">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted-foreground sm:text-[0.8125rem]">
                  {format ? <span className="font-semibold text-foreground/90">{format}</span> : null}
                  {year ? (
                    <span className="inline-flex items-center gap-2.5">
                      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      {season ? `${season} ${year}` : year}
                    </span>
                  ) : null}
                  {anime.episodes ? (
                    <span className="inline-flex items-center gap-2.5">
                      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      {anime.episodes} bölüm
                    </span>
                  ) : null}
                  {status ? (
                    <span className="inline-flex items-center gap-2.5">
                      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      {status}
                    </span>
                  ) : null}
                  {age ? (
                    <span className="inline-flex items-center gap-2.5 font-semibold text-foreground/85">
                      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                      {age}
                    </span>
                  ) : null}
                </div>

                <h1 className="mt-2 font-secondary text-[1.85rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-balance sm:text-4xl lg:text-[2.85rem] tv:text-[3.25rem]">
                  {anime.displayTitle}
                </h1>

                {infoMeta ? <p className="sr-only">{infoMeta}</p> : null}

                {genreLabels.length > 0 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground sm:text-[0.8125rem]" aria-label="Türler">
                    {genreLabels.map((label, index) => (
                      <span key={`${label}-${index}`} className="inline-flex items-center gap-2">
                        {index > 0 ? <span aria-hidden="true" className="text-border">·</span> : null}
                        <Link
                          href={`/anime?tur=${encodeURIComponent(anime.genres[index] ?? label ?? "")}`}
                          className="transition-colors hover:text-foreground"
                        >
                          {label}
                        </Link>
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-5 flex flex-nowrap items-center gap-2 sm:max-w-lg">
                  <Link
                    href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                    className={cn(
                      buttonVariants({
                        size: "default",
                        className: "h-11 min-w-0 flex-1 rounded-control text-sm font-bold shadow-lg tv:h-14 tv:text-base",
                      }),
                    )}
                  >
                    <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                    <span className="truncate font-bold">
                      {isResume ? `${resumeAt.episodeNumber}. bölümden devam` : `${watchTarget.episodeNumber}. bölümü izle`}
                    </span>
                  </Link>
                  <AnimeActions
                    animeId={anime.id}
                    initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
                    community={community}
                    inline
                  />
                  <ShareButton
                    title={anime.displayTitle}
                    path={`/anime/${anime.slug}`}
                    compact
                    anime={{
                      id: anime.id,
                      slug: anime.slug,
                      title: anime.displayTitle,
                      coverUrl: anime.coverUrl ?? null,
                      episodes: anime.episodes ?? null,
                      seasonYear: anime.seasonYear ?? null,
                    }}
                  />
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  {anilistScore ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="score-source">AniList</span>
                      <span className="font-semibold tabular-nums">{anilistScore}</span>
                      <span className="text-muted-foreground">/ 10</span>
                    </span>
                  ) : null}
                  {studioNames.length > 0 ? (
                    <span className="min-w-0 text-muted-foreground">
                      <span className="font-medium text-foreground">Stüdyo:</span> {studioNames.join(", ")}
                    </span>
                  ) : null}
                </div>

                {cleanSynopsis ? <ExpandableText text={cleanSynopsis} className="mt-3 max-w-[66ch]" /> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="page-frame pt-4">
          {/* 2. Sayfa içi gezinme — uzun künyede yön kaybını önler. */}
          <DetailSectionNav items={sectionNav} />

          {/* 7. Bölümler: sezon seçici + yatay kart rafı. */}
          <div id="bolumler" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <EpisodeGrid
              slug={anime.slug}
              episodes={episodeNumbers}
              resumeEpisode={resumeAt?.episodeNumber ?? null}
              watchedEpisodes={completedEpisodes}
              posterUrl={anime.bannerUrl ?? anime.coverUrl}
              posterColor={anime.coverColor}
              progress={progressByEpisode}
              airDates={airDatesByEpisode}
              episodeMedia={episodeMedia}
              episodeMinutes={anime.durationMin}
            />
          </div>

          {/* 8. Eleştiriler ve yorumlar: künyeden önce. */}
          <div id="elestiriler" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <AnimeReviews animeId={anime.id} />
          </div>

          <div id="yorumlar" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <CommentsSection animeId={anime.id} episode={null} viewerImage={sessionUser?.image ?? null} />
          </div>

          {/* 9. Künye panelleri. */}
          <section id="kunye" aria-labelledby="kunye-baslik" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <h2 id="kunye-baslik" className="screen-head">
              Detaylar
            </h2>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {detailCards.length > 0 ? (
                detailCards.map((rows, index) => <DetailCard key={index} rows={rows} />)
              ) : (
                <p className="rounded-surface border bg-card p-4 text-sm text-muted-foreground shadow-surface">Künye bilgisi henüz eklenmedi.</p>
              )}
            </div>
          </section>

          {trailerId ? (
            <section id="fragman" aria-labelledby="fragman-baslik" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
              <h2 id="fragman-baslik" className="screen-head">
                Fragman
              </h2>
              <div className="mt-2.5 overflow-hidden rounded-surface border">
                <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={backdrop} />
              </div>
            </section>
          ) : null}

          {similar.length > 0 ? (
            <section aria-label="Benzer animeler" className="mt-7 flex flex-col gap-2.5">
              <header className="flex items-center justify-between gap-4">
                <h2 className="screen-head">Benzer animeler</h2>
                {anime.genres[0] ? (
                  <Link href={`/anime?tur=${encodeURIComponent(anime.genres[0])}`} className="section-link shrink-0">
                    Tümü
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                ) : null}
              </header>
              <RailScroller label="Benzer animeler" className="">
                {similar.map((item) => (
                  <li key={item.id} className="shrink-0">
                    <AnimeCard anime={item} />
                  </li>
                ))}
              </RailScroller>
            </section>
          ) : null}

        </div>
      </article>

      <AnimeStickyActions slug={anime.slug} episodeNumber={watchTarget.episodeNumber} isResume={isResume} />
    </>
  );
}
