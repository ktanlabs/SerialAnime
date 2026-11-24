import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarDays, ChevronRight, Play, Star } from "lucide-react";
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
import { CommentsSection } from "@/components/anime/CommentsSection";
import { Reveal } from "@/components/motion/Reveal";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { ShareButton } from "@/components/anime/ShareButton";
import { TrailerFacade } from "@/components/anime/TrailerFacade";
import { LocalTime } from "@/components/calendar/LocalTime";
import { RailScroller } from "@/components/ui/RailScroller";
import { findAnimeByAnilistId, listSimilar } from "@/lib/catalog/catalog";
import { getCommunityStats, getLibraryEntry } from "@/lib/library/library";
import { getEpisodeMediaQuick } from "@/lib/tmdb/episode-media";
import { SITE_NAME } from "@/lib/core/site";
import { getSessionUser } from "@/lib/auth/viewer";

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
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
  const mainStudios = anime.studios.filter((studio) => studio.isMain);
  const studioNames = (mainStudios.length > 0 ? mainStudios : anime.studios).map((studio) => studio.name);
  const trailerId = anime.trailerSite === "youtube" && isSafeYouTubeId(anime.trailerId) ? anime.trailerId : null;
  // Vitrin görseli: geniş afiş varsa o, yoksa poster büyütülerek kullanılır.
  const backdrop = anime.bannerUrl ?? anime.coverUrl;
  const startDate = formatDate(anime.startDate);
  // Türkçe özet varsa o gösterilir; yoksa AniList'in İngilizce özeti (etiketlenerek) kullanılır.
  const turkishSynopsis = anime.synopsisTr?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;
  const originalSynopsis = anime.synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() ?? null;
  const cleanSynopsis = turkishSynopsis ?? originalSynopsis;
  const synopsisIsTurkish = turkishSynopsis !== null;

  // Yan sütundaki künye: tek panelde etiket–değer satırları (puan, durum, tarih, stüdyo…).
  const facts = [
    score ? { label: "AniList puanı", value: `${score} / 5` } : null,
    community.ratingAverage !== null
      ? {
          label: "Topluluk",
          value: `${community.ratingAverage.toString().replace(".", ",")} / 5 · ${community.ratingCount} oy`,
        }
      : null,
    status ? { label: "Durum", value: status } : null,
    anime.episodes ? { label: "Bölüm", value: `${anime.episodes} bölüm` } : null,
    anime.durationMin ? { label: "Süre", value: `${anime.durationMin} dk` } : null,
    season && anime.seasonYear ? { label: "Sezon", value: `${season} ${anime.seasonYear}` } : null,
    startDate ? { label: "Yayın", value: startDate } : null,
    studioNames.length > 0 ? { label: "Stüdyo", value: studioNames.join(", ") } : null,
    age ? { label: "Yaş sınıfı", value: age } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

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

      {/* Mobilde yapışkan eylem çubuğu var: içerik çubuğun altında kalmayacak kadar alt boşluk. */}
      <article className="-mx-4 -mt-[calc(var(--header-h)+env(safe-area-inset-top,0px))] pb-28 sm:-mx-6 sm:pb-16 lg:-mx-8">
        {/*
         * 1. Vitrin — akış servisi künyesi.
         * Geniş afiş ekranı kaplar; puan/format/durum kapsülleri, dev başlık, tür
         * etiketleri ve tek birincil eylem altta yığılır. Liste ve paylaşım ikinci
         * satırdadır; hiçbir düğme başlığı sıkıştırmaz.
         */}
        <header
          className="relative isolate overflow-hidden bg-[#07070c]"
          style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
        >
          {backdrop ? (
            <>
              <Image
                src={backdrop}
                alt=""
                fill
                priority
                unoptimized
                sizes="100vw"
                className="ken-burns -z-20 object-cover object-[center_20%]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-10"
                style={{
                  backgroundImage:
                    "linear-gradient(to top, var(--background) 0%, oklch(0.118 0.012 300 / 0.95) 16%, oklch(0.118 0.012 300 / 0.5) 48%, oklch(0.05 0.01 300 / 0.3) 100%), linear-gradient(to right, oklch(0.05 0.01 300 / 0.7) 0%, transparent 70%)",
                }}
              />
            </>
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                backgroundImage:
                  "radial-gradient(110% 90% at 18% 10%, oklch(0.72 0.2 22 / 0.4), transparent 62%), linear-gradient(180deg, #07070c, #0d0d16)",
              }}
            />
          )}

          <div className="relative mx-auto flex min-h-[33rem] w-full max-w-5xl flex-col justify-end px-4 pb-7 pt-[calc(var(--header-h)+env(safe-area-inset-top,0px)+2rem)] sm:min-h-[38rem] sm:px-6 sm:pb-10 lg:min-h-[42rem] lg:px-8">
            <p className="kicker-plain text-white/70">
              <span className="aurora-bg size-1.5 rounded-full dot-pulse" aria-hidden="true" />
              {format ?? "Anime"}
              {status ? <span className="text-white/40">·</span> : null}
              {status}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {score ? (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[0.76rem] font-bold tabular-nums text-white ring-1 ring-white/20 backdrop-blur-md">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                  <span className="sr-only">AniList puanı (5 üzerinden)</span>
                </span>
              ) : null}
              {community.ratingAverage !== null ? (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[0.72rem] font-bold tabular-nums text-white/90 ring-1 ring-white/15 backdrop-blur-md">
                  {community.ratingAverage.toString().replace(".", ",")} / 5
                  <span className="font-medium text-white/55">· {community.ratingCount} oy</span>
                </span>
              ) : null}
              {age ? (
                <span className="inline-flex h-7 items-center rounded-full bg-white/10 px-2.5 text-[0.72rem] font-semibold text-white/85 ring-1 ring-white/15 backdrop-blur-md">
                  {age}
                </span>
              ) : null}
            </div>

            <h1 className="display-title mt-3 max-w-[22ch] text-[clamp(2.2rem,8.5vw,4.1rem)] text-white">
              {anime.displayTitle}
            </h1>
            {anime.titleRomaji || anime.titleNative ? (
              <p className="mt-2 line-clamp-1 max-w-xl text-[0.8rem] text-white/55">
                {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
              </p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[0.78rem] font-medium text-white/75 sm:text-[0.84rem]">
              {[
                anime.episodes ? `${anime.episodes} bölüm` : null,
                anime.durationMin ? `${anime.durationMin} dk` : null,
                season && anime.seasonYear ? `${season} ${anime.seasonYear}` : null,
                studioNames.length > 0 ? studioNames.join(", ") : null,
              ]
                .filter((part): part is string => part !== null)
                .map((part, partIndex) => (
                  <span key={part} className="inline-flex items-center gap-2.5">
                    {partIndex === 0 ? null : (
                      <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                    )}
                    {part}
                  </span>
                ))}
              {community.saveCount > 0 ? (
                <span className="inline-flex items-center gap-2.5">
                  <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                  {community.saveCount} kişi listesinde
                </span>
              ) : null}
            </div>

            {anime.genres.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {anime.genres.slice(0, 4).map((genre) => (
                  <Link
                    key={genre}
                    href={`/anime?tur=${encodeURIComponent(genre)}`}
                    className="press inline-flex h-7 items-center rounded-full bg-white/10 px-2.5 text-[0.7rem] font-semibold text-white/85 ring-1 ring-white/10 backdrop-blur-md transition-colors hover:bg-white/15 hover:text-white"
                  >
                    {labelOf(GENRE_LABELS, genre)}
                  </Link>
                ))}
              </div>
            ) : null}

            {/* Satır sınırı yalnızca `line-clamp` ile: künye İngilizce özetle şişmez. */}
            {cleanSynopsis ? (
              <p className="mt-3 line-clamp-3 max-w-xl text-[0.88rem] leading-relaxed text-white/80 text-pretty sm:text-[0.95rem]">
                {cleanSynopsis}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link
                href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                className="cta-primary min-w-0 max-w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                <span className="truncate">
                  {isResume
                    ? `${resumeAt.episodeNumber}. bölümden devam et`
                    : `${watchTarget.episodeNumber}. bölümü izle`}
                </span>
              </Link>

              {trailerId ? (
                <a
                  href="#fragman"
                  className="cta-ghost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Fragman
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              ) : (
                <a
                  href="#bolumler"
                  className="cta-ghost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Bölümler
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {/* Kullanıcı listeleri: koyu vitrin üzerinde cam kapsül. */}
              <div className="flex h-12 min-w-0 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 px-1 backdrop-blur-md [&_button]:h-11 [&_button]:rounded-full [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-3 [&_button]:text-white [&_button:hover]:bg-white/15">
                <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} />
              </div>
              <ShareButton title={anime.displayTitle} path={`/anime/${anime.slug}`} />
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
          {/*
           * 2. İzleme durumu — kesintisiz devam için tek yüzey.
           * Sayaç, ilerleme ve sıradaki bölüm aynı kartta; mobilde alt alta.
           */}
          {episodeNumbers.length > 0 || (anime.nextEpisode && anime.nextAiringAt) ? (
            <Reveal>
              <section
                aria-label="İzleme durumu"
                className="mt-5 flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    aria-hidden="true"
                    className="aurora-bg grid size-11 shrink-0 place-items-center rounded-full text-[#0b0b12] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.9)]"
                  >
                    <Play className="size-4 translate-x-px fill-current" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[0.9rem] font-bold tracking-[-0.02em]">
                      {isResume
                        ? `${resumeAt.episodeNumber}. bölümde kaldın`
                        : watchedCount > 0
                          ? `${watchedCount} bölüm izlendi`
                          : "Bu yapımı henüz izlemeye başlamadın"}
                    </p>
                    <p className="mt-1 text-[0.74rem] leading-relaxed text-muted-foreground">
                      {episodeNumbers.length > 0
                        ? `${watchedCount}/${episodeNumbers.length} bölüm · ${remainingCount} kaldı · toplam ${totalHours}`
                        : "Bölüm bilgisi henüz eklenmedi"}
                      {resumeAt?.positionSec ? ` · ${formatWatchTime(resumeAt.positionSec)} kaldığın yer` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:max-w-[17rem]">
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-foreground/10"
                    role="progressbar"
                    aria-label="Kaldığın yer"
                    aria-valuenow={progressPercent ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      className="aurora-bg block h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${progressPercent ?? 0}%` }}
                    />
                  </div>
                  {anime.nextEpisode && anime.nextAiringAt ? (
                    <p className="flex items-start gap-1.5 text-[0.72rem] text-muted-foreground">
                      <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        {anime.nextEpisode}. bölüm · <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
                      </span>
                    </p>
                  ) : null}
                </div>
              </section>
            </Reveal>
          ) : null}

          {/* 3. Puan, beğeni ve liste: künyenin hemen altında. */}
          <div id="liste" className="scroll-mt-[calc(var(--header-h)+1rem)]">
            <AnimeActions
              animeId={anime.id}
              totalEpisodes={anime.episodes}
              initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
              community={community}
            />
          </div>

          {/* 4. Bölümler: sayfanın kalbi, künyenin hemen ardından. */}
          <section id="bolumler" className="mt-10 scroll-mt-[calc(var(--header-h)+1rem)]">
            <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <p className="kicker mb-1.5">Bölüm akışı</p>
                <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">Bölümler</h2>
              </div>
              {episodeNumbers.length > 0 ? (
                <p className="pb-1 text-[0.76rem] font-semibold tabular-nums text-muted-foreground">
                  <span className="text-primary">{watchedCount}</span> / {episodeNumbers.length} izlendi
                </p>
              ) : null}
            </header>

            {episodeNumbers.length > 0 ? (
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
                <span
                  className="aurora-bg block h-full rounded-full"
                  style={{ width: `${Math.round((watchedCount / episodeNumbers.length) * 100)}%` }}
                />
              </div>
            ) : null}

            <EpisodeGrid
              header={false}
              slug={anime.slug}
              episodes={episodeNumbers}
              resumeEpisode={resumeAt?.episodeNumber ?? null}
              watchedEpisodes={completedEpisodes}
              posterUrl={anime.bannerUrl ?? anime.coverUrl}
              posterColor={anime.coverColor}
              progress={progressByEpisode}
              airDates={airDatesByEpisode}
              episodeMedia={episodeMedia}
            />
            <p className="mt-2.5 text-[0.7rem] leading-relaxed text-muted-foreground">
              Altyazı yoksa oynatıcı Türkçe altyazıyı otomatik arar; bulunamazsa video altyazısız açılır.
            </p>
          </section>

          {/* 5. Özet + künye: okuma solda, künye masaüstünde sabit yan sütunda. */}
          <section
            id="ozet"
            className="mt-11 grid scroll-mt-[calc(var(--header-h)+1rem)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10"
          >
            <div className="min-w-0">
              <p className="kicker mb-1.5">Hikâye</p>
              <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">Özet</h2>
              {cleanSynopsis ? (
                <>
                  <p className="mt-3 max-w-2xl text-[0.92rem] leading-[1.75] text-foreground/80 text-pretty">
                    {cleanSynopsis}
                  </p>
                  <p className="mt-2 text-[0.7rem] text-muted-foreground">
                    {synopsisIsTurkish ? "Özet metni Türkçeye çevrilmiştir." : "Özet metni AniList'ten alınmıştır."}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-[0.9rem] text-muted-foreground">Bu yapım için özet henüz eklenmedi.</p>
              )}

              {anime.genres.length > 0 ? (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {anime.genres.map((genre) => (
                    <Link
                      key={genre}
                      href={`/anime?tur=${encodeURIComponent(genre)}`}
                      className="press inline-flex h-9 items-center rounded-full bg-foreground/5 px-3.5 text-[0.78rem] font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-foreground/10"
                    >
                      {labelOf(GENRE_LABELS, genre)}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <aside aria-label="Künye" className="min-w-0">
              <div className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
                <h2 className="kicker">Künye</h2>
                {facts.length > 0 ? (
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1 lg:gap-y-3.5">
                    {facts.map((fact) => (
                      <div key={fact.label} className="min-w-0 border-t border-foreground/5 pt-2.5 first:border-0 first:pt-0 lg:border-0 lg:pt-0">
                        <dt className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                          {fact.label}
                        </dt>
                        <dd className="mt-1 text-[0.86rem] font-semibold leading-snug text-balance">{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">Künye bilgisi henüz eklenmedi.</p>
                )}
              </div>
            </aside>
          </section>

          {trailerId ? (
            <section id="fragman" className="mt-11 scroll-mt-[calc(var(--header-h)+1rem)]">
              <p className="kicker mb-1.5">İzle</p>
              <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">Fragman</h2>
              <div className="mt-3 overflow-hidden rounded-3xl bg-card ring-1 ring-foreground/10">
                <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
              </div>
            </section>
          ) : null}

          {similar.length > 0 ? (
            <section aria-label="Benzer animeler" className="mt-11 flex flex-col gap-3.5">
              <header className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="kicker mb-1.5">Aynı damak tadı</p>
                  <h2 className="text-[1.3rem] font-black tracking-[-0.045em] sm:text-[1.7rem]">Benzer animeler</h2>
                </div>
                {anime.genres[0] ? (
                  <Link
                    href={`/anime?tur=${encodeURIComponent(anime.genres[0])}`}
                    className="pill-link"
                  >
                    Tümü
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </header>
              <RailScroller
                label="Benzer animeler"
                className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
              >
                {similar.map((item) => (
                  <li key={item.id} className="shrink-0">
                    <AnimeCard anime={item} />
                  </li>
                ))}
              </RailScroller>
            </section>
          ) : null}

          {/* 6. Yorumlar: okuma akışının sonu. */}
          <div id="yorumlar" className="mt-11 scroll-mt-[calc(var(--header-h)+1rem)]">
            <CommentsSection animeId={anime.id} episode={null} />
          </div>
        </div>
      </article>

      <AnimeStickyActions slug={anime.slug} episodeNumber={watchTarget.episodeNumber} isResume={isResume} />
    </>
  );
}
