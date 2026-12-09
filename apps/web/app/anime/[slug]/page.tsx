import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarDays, ChevronRight, Play } from "lucide-react";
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
import { AddToListButton } from "@/components/lists/AddToListButton";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { AnimeActions } from "@/components/anime/AnimeActions";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { AnimeStickyActions } from "@/components/anime/AnimeStickyActions";
import { BackButton } from "@/components/anime/BackButton";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { DetailSectionNav } from "@/components/anime/DetailSectionNav";
import { Reveal } from "@/components/motion/Reveal";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { ShareButton } from "@/components/anime/ShareButton";
import { TrailerFacade } from "@/components/anime/TrailerFacade";
import { LocalTime } from "@/components/calendar/LocalTime";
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
      images: anime.coverUrl ? [{ url: anime.coverUrl }] : undefined,
    },
    twitter: { card: "summary_large_image", title: anime.displayTitle, description },
  };
}

/** Kaldığı yer: "12:34" ya da bir saatten uzun bölümlerde "1:02:03". */
function formatWatchTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`;
}

/** "2024-04-06" → "6 Nisan 2024". */
function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Künye kartı: etiket üstte, değer altında (ekran görüntüsündeki cam paneller). */
function DetailCard({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <section className="glass-card p-4">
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
  const progressPercent =
    resumeAt?.positionSec && anime.durationMin
      ? Math.min(100, Math.round((resumeAt.positionSec / (anime.durationMin * 60)) * 100))
      : null;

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
  const synopsisIsTurkish = turkishSynopsis !== null || tmdbSynopsis !== null;

  const genreLabels = anime.genres.map((genre) => labelOf(GENRE_LABELS, genre));

  // Sayfa içi gezinme: yalnızca gerçekten çizilen bölümler listelenir.
  const sectionNav = [
    { id: "bolumler", label: "Bölümler" },
    ...(episodeNumbers.length > 0 || (anime.nextEpisode && anime.nextAiringAt)
      ? [{ id: "izleme", label: "Kaldığın yer" }]
      : []),
    { id: "liste", label: "Puanla" },
    { id: "ozet", label: "Özet" },
    { id: "kunye", label: "Detaylar" },
    ...(trailerId ? [{ id: "fragman", label: "Fragman" }] : []),
    { id: "yorumlar", label: "Yorumlar" },
  ];
  const year = anime.seasonYear ?? (anime.startDate ? Number(anime.startDate.slice(0, 4)) : null);

  // Afiş altındaki tek satır künye: "Aksiyon & Macera · 1999 · 23 bölüm".
  const heroMeta = [
    genreLabels.slice(0, 2).join(" & "),
    year ? String(year) : null,
    anime.episodes ? `${anime.episodes} bölüm` : format,
  ].filter((part): part is string => Boolean(part));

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
  const communityPercent =
    community.ratingAverage !== null ? Math.round((community.ratingAverage / 5) * 100) : null;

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
      community.ratingCount > 0 && community.ratingAverage !== null
        ? { label: "Topluluk oyu", value: `${community.ratingCount} oy · ${community.ratingAverage} / 5` }
        : null,
    ],
  ]
    .map((rows) => rows.filter((row): row is { label: string; value: string } => row !== null))
    .filter((rows) => rows.length > 0);

  // İzleme panosu: izlenen/kalan/toplam süre tek satırda; ilerleme çubuğu sağında.
  const watchedCount = completedEpisodes.length;
  const remainingCount = Math.max(0, episodeNumbers.length - watchedCount);
  const totalHours = anime.durationMin
    ? `${Math.max(1, Math.round((episodeNumbers.length * anime.durationMin) / 60))} sa`
    : "—";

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

      <article className="relative -mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] pb-28 sm:-mx-6 sm:pb-16 lg:-mx-8">
        {/*
         * Ekranın ışığı: afişin kendisi, bulanık ve karartılmış hâlde sayfanın
         * arkasında durur. Göz afişten başlar; zemin tek renk kalır.
         */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[38rem] overflow-hidden">
          {backdrop ? (
            <Image
              src={backdrop}
              alt=""
              fill
              priority
              unoptimized
              sizes="100vw"
              className="screen-ambient object-cover object-[center_18%]"
            />
          ) : null}
          <span className="absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0.09_0.01_300/0.55)_0%,oklch(0.09_0.01_300/0.8)_32%,oklch(0.09_0.01_300/0.94)_58%,var(--background)_88%)]" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.75rem)] sm:px-6 lg:px-8">
          {/* 1. Afiş kartı — ekranın odak noktası. */}
          <div className="relative overflow-hidden rounded-[1.35rem] bg-[#0b0b12] ring-1 ring-white/12 shadow-[0_28px_70px_-40px_oklch(0_0_0_/_0.95)]">
            <div className="relative aspect-[16/10] sm:aspect-[16/9]">
              {backdrop ? (
                <Image
                  src={backdrop}
                  alt=""
                  fill
                  priority
                  unoptimized
                  sizes="(min-width: 768px) 768px, 100vw"
                  className="object-cover object-[center_24%]"
                />
              ) : null}
              <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.55)_0%,transparent_46%,oklch(0_0_0/0.18)_100%)]" />

              <BackButton />

              <Link
                href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                aria-label={isResume ? `${resumeAt.episodeNumber}. bölümden devam et` : "İzlemeye başla"}
                className="press absolute right-3 top-3 grid size-11 place-items-center rounded-full border border-white/30 bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
              >
                <Play className="size-4 translate-x-px fill-current" aria-hidden="true" />
              </Link>

              {age ? (
                <span className="absolute bottom-3 left-3 inline-flex h-6 items-center rounded-md bg-black/60 px-2 text-[0.6875rem] font-bold text-white backdrop-blur-sm">
                  {age}
                </span>
              ) : null}
            </div>
          </div>

          {/* 2. Yapımın logosu + tek satır künye: ekranın ortası. */}
          <h1 className="sr-only">{anime.displayTitle}</h1>
          {artwork?.logoUrl ? (
            <div className="mt-4 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- TMDB logosu saydam PNG; boyutu sınıf belirler */}
              <img src={artwork.logoUrl} alt="" className="screen-logo" />
            </div>
          ) : (
            <p
              aria-hidden="true"
              className="wordmark mt-4 text-center text-[clamp(1.1rem,5.2vw,1.55rem)] text-foreground"
            >
              {anime.displayTitle}
            </p>
          )}
          {heroMeta.length > 0 ? (
            <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[0.875rem] font-medium text-foreground/70">
              {heroMeta.map((part, index) => (
                <span key={part} className="inline-flex items-center gap-2">
                  {index > 0 ? <span aria-hidden="true" className="size-1 rounded-full bg-foreground/35" /> : null}
                  {part}
                </span>
              ))}
            </p>
          ) : null}

          {/* 3. Eylemler: beyaz oynat kapsülü + cam kapsüller. */}
          <div className="mt-3.5 flex items-stretch gap-2">
            <Link
              href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
              className={cn(buttonVariants({ size: "default" }), "min-w-0 flex-1 px-4")}
            >
              <Play className="size-[1.05rem] shrink-0 fill-current" aria-hidden="true" />
              <span className="truncate">
                {isResume ? `${resumeAt.episodeNumber}. bölümden devam` : `${watchTarget.episodeNumber}. bölümü izle`}
              </span>
            </Link>
            <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} variant="pill" />
            <ShareButton title={anime.displayTitle} path={`/anime/${anime.slug}`} compact />
          </div>

          {/* 4. Sayfa içi gezinme — uzun künyede yön kaybını önler. */}
          <DetailSectionNav items={sectionNav} />

          {/* 5. Bilgi kartı — afişin ışığını taşıyan cam panel. */}
          <section aria-labelledby="bilgi-baslik" className="glass-card mt-4 p-4 sm:p-5">
            <h2 id="bilgi-baslik" className="text-[0.75rem] font-bold uppercase tracking-[0.08em] text-foreground/50">
              Hakkında
            </h2>
            {infoMeta ? <p className="mt-1.5 text-[0.75rem] leading-relaxed text-foreground/65">{infoMeta}</p> : null}

            {anilistScore || communityPercent !== null ? (
              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
                {anilistScore ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="score-source bg-imdb">AniList</span>
                    <span className="text-[0.875rem] font-bold tabular-nums">{anilistScore}</span>
                    <span className="text-[0.75rem] font-medium text-foreground/55">/ 10</span>
                  </span>
                ) : null}
                {communityPercent !== null ? (
                  <span className="flex min-w-[9.5rem] flex-1 items-center gap-2">
                    <span className="score-source bg-tmdb">Topluluk</span>
                    <span
                      className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-foreground/15"
                      role="img"
                      aria-label={`Topluluk puanı yüzde ${communityPercent}`}
                    >
                      <span className="absolute inset-y-0 left-0 rounded-full bg-tmdb" style={{ width: `${communityPercent}%` }} />
                    </span>
                    <span className="text-[0.8125rem] font-bold tabular-nums">%{communityPercent}</span>
                  </span>
                ) : null}
              </div>
            ) : null}

            {cleanSynopsis ? (
              <p className="mt-3 line-clamp-4 text-[0.8125rem] leading-[1.65] text-foreground/80 text-pretty">
                {cleanSynopsis}
              </p>
            ) : null}

            {studioNames.length > 0 ? (
              <p className="mt-2.5 text-[0.75rem] leading-relaxed text-foreground/65">
                <span className="font-bold text-foreground">Stüdyo:</span> {studioNames.join(", ")}
              </p>
            ) : null}
          </section>

          {/* 5. İzleme durumu: ince cam şerit, tek satır bilgi. */}
          {episodeNumbers.length > 0 || (anime.nextEpisode && anime.nextAiringAt) ? (
            <Reveal>
              <section
                id="izleme"
                aria-labelledby="izleme-baslik"
                className="glass-card mt-3 flex scroll-mt-[calc(var(--header-h)+3.5rem)] items-center gap-3.5 p-4"
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background">
                  <Play className="size-4 translate-x-px fill-current" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id="izleme-baslik" className="truncate text-[0.875rem] font-semibold tracking-[-0.015em]">
                    {isResume
                      ? `${resumeAt.episodeNumber}. bölümde kaldın`
                      : watchedCount > 0
                        ? `${watchedCount} bölüm izlendi`
                        : "Bu yapımı henüz izlemeye başlamadın"}
                  </h2>
                  <p className="mt-0.5 truncate text-[0.75rem] leading-relaxed text-foreground/60">
                    {episodeNumbers.length > 0
                      ? `${watchedCount}/${episodeNumbers.length} bölüm · ${remainingCount} kaldı · toplam ${totalHours}`
                      : "Bölüm bilgisi henüz eklenmedi"}
                    {resumeAt?.positionSec ? ` · ${formatWatchTime(resumeAt.positionSec)} kaldığın yer` : ""}
                  </p>
                  <div
                    className="mt-2 h-1 overflow-hidden rounded-full bg-foreground/15"
                    role="progressbar"
                    aria-label="Kaldığın yer"
                    aria-valuenow={progressPercent ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      className="block h-full rounded-full bg-foreground"
                      style={{ width: `${progressPercent ?? 0}%` }}
                    />
                  </div>
                  {anime.nextEpisode && anime.nextAiringAt ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[0.75rem] text-foreground/60">
                      <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {anime.nextEpisode}. bölüm ·{" "}
                        <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
                      </span>
                    </p>
                  ) : null}
                </div>
              </section>
            </Reveal>
          ) : null}

          {/* 6. Puan, beğeni ve liste. */}
          <div id="liste" className="scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <AnimeActions
              animeId={anime.id}
              totalEpisodes={anime.episodes}
              initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
              community={community}
            />
          </div>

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

          {/* 8. Özet + künye panelleri. */}
          <section id="ozet" className="mt-7 grid scroll-mt-[calc(var(--header-h)+3.5rem)] gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-6">
            <div className="min-w-0">
              <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Özet</h2>
              {cleanSynopsis ? (
                <>
                  <p className="mt-2 max-w-[68ch] text-[0.8125rem] leading-[1.7] text-foreground/75 text-pretty">
                    {cleanSynopsis}
                  </p>
                  <p className="mt-2 text-[0.75rem] text-foreground/50">
                    {synopsisIsTurkish ? "Özet metni Türkçeye çevrilmiştir." : "Özet metni AniList'ten alınmıştır."}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[0.875rem] text-foreground/60">Bu yapım için özet henüz eklenmedi.</p>
              )}

              {anime.genres.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Tüm türler">
                  {anime.genres.map((genre) => (
                    <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
                      {labelOf(GENRE_LABELS, genre)}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <aside id="kunye" aria-labelledby="kunye-baslik" className="min-w-0 scroll-mt-[calc(var(--header-h)+3.5rem)]">
              <h2 id="kunye-baslik" className="text-[1.0625rem] font-bold tracking-[-0.02em]">
                Detaylar
              </h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                {detailCards.length > 0 ? (
                  detailCards.map((rows, index) => <DetailCard key={index} rows={rows} />)
                ) : (
                  <p className="glass-card p-4 text-[0.875rem] text-foreground/60">Künye bilgisi henüz eklenmedi.</p>
                )}
              </div>
            </aside>
          </section>

          {trailerId ? (
            <section id="fragman" aria-labelledby="fragman-baslik" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
              <h2 id="fragman-baslik" className="text-[1.0625rem] font-bold tracking-[-0.02em]">
                Fragman
              </h2>
              <div className="mt-2.5 overflow-hidden rounded-[1.35rem] ring-1 ring-foreground/10">
                <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={backdrop} />
              </div>
            </section>
          ) : null}

          {similar.length > 0 ? (
            <section aria-label="Benzer animeler" className="mt-7 flex flex-col gap-2.5">
              <header className="flex items-center justify-between gap-4">
                <h2 className="text-[1.0625rem] font-bold tracking-[-0.02em]">Benzer animeler</h2>
                {anime.genres[0] ? (
                  <Link href={`/anime?tur=${encodeURIComponent(anime.genres[0])}`} className="chip">
                    Tümü
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </header>
              <RailScroller label="Benzer animeler" className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                {similar.map((item) => (
                  <li key={item.id} className="shrink-0">
                    <AnimeCard anime={item} />
                  </li>
                ))}
              </RailScroller>
            </section>
          ) : null}

          {/* 9. Yorumlar: okuma akışının sonu. */}
          <div id="yorumlar" className="mt-7 scroll-mt-[calc(var(--header-h)+3.5rem)]">
            <CommentsSection animeId={anime.id} episode={null} />
          </div>
        </div>
      </article>

      <AnimeStickyActions slug={anime.slug} episodeNumber={watchTarget.episodeNumber} isResume={isResume} />
    </>
  );
}
