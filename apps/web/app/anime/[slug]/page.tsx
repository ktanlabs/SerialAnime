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
      <article className="-mx-4 -mt-4 pb-28 sm:-mx-6 sm:pb-14 lg:-mx-8">
        {/*
         * 1. Künye perdesi — akış servisi başlık sayfası.
         * Afiş ekranı kaplar; puan/tür/süre rozetleri, dev başlık, tek satır özet ve
         * tek birincil eylem altta durur. Liste ve paylaşım ikincil satırdadır.
         */}
        <header
          className="relative isolate overflow-hidden bg-[#07080c]"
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
                className="-z-20 object-cover object-[center_22%]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-10"
                style={{
                  backgroundImage:
                    "linear-gradient(to top, #07080c 0%, oklch(0.04 0 0 / 0.9) 22%, oklch(0.04 0 0 / 0.5) 52%, oklch(0 0 0 / 0.35) 100%)",
                }}
              />
            </>
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                backgroundImage:
                  "radial-gradient(110% 90% at 18% 10%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.34), transparent 62%), linear-gradient(180deg, #07080c, #0c0e14)",
              }}
            />
          )}

          <div className="relative mx-auto flex min-h-[27rem] w-full max-w-5xl flex-col justify-end px-4 pb-6 pt-20 sm:min-h-[32rem] sm:px-6 sm:pb-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-2 text-[0.64rem] font-bold uppercase tracking-[0.14em] text-white/75">
              {score ? (
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-white/15 px-1.5 py-1 font-bold text-white ring-1 ring-white/15 backdrop-blur-sm">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                  <span className="sr-only">puan</span>
                </span>
              ) : null}
              {format ? <span className="text-white">{format}</span> : null}
              {[status, age].filter((part): part is string => Boolean(part)).map((part) => (
                <span key={part} className="inline-flex items-center gap-2 text-white/65">
                  <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                  {part}
                </span>
              ))}
            </div>

            <h1 className="display-title mt-2 max-w-[24ch] text-[clamp(2.05rem,8.5vw,3.6rem)] text-white">
              {anime.displayTitle}
            </h1>
            {anime.titleRomaji || anime.titleNative ? (
              <p className="mt-1.5 line-clamp-1 text-[0.8rem] text-white/55">
                {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
              </p>
            ) : null}

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.78rem] font-medium text-white/70 sm:text-[0.84rem]">
              {[
                anime.episodes ? `${anime.episodes} bölüm` : null,
                anime.durationMin ? `${anime.durationMin} dk` : null,
                season && anime.seasonYear ? `${season} ${anime.seasonYear}` : null,
                studioNames.length > 0 ? studioNames.join(", ") : null,
              ]
                .filter((part): part is string => part !== null)
                .map((part) => (
                  <span key={part} className="inline-flex items-center gap-2">
                    <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                    {part}
                  </span>
                ))}
              {community.saveCount > 0 ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-white/30" aria-hidden="true" />
                  {community.saveCount} kişi listesinde
                </span>
              ) : null}
            </div>

            {/* Satır sınırı yalnızca `line-clamp` ile: künye İngilizce özetle şişmez. */}
            {cleanSynopsis ? (
              <p className="mt-2.5 line-clamp-3 max-w-xl text-[0.86rem] leading-relaxed text-white/75 text-pretty sm:text-[0.92rem]">
                {cleanSynopsis}
              </p>
            ) : null}

            <div className="mt-5 grid grid-cols-[1fr_auto] items-center gap-2 sm:flex sm:gap-3">
              <Link
                href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-white px-6 text-[0.95rem] font-bold text-black hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:px-8"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                <span className="truncate">
                  {isResume ? `${resumeAt.episodeNumber}. bölümden devam et` : `${watchTarget.episodeNumber}. bölümü izle`}
                </span>
              </Link>

              {trailerId ? (
                <a
                  href="#fragman"
                  className="press inline-flex h-12 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 text-[0.9rem] font-semibold text-white backdrop-blur-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Fragman
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              ) : (
                <a
                  href="#bolumler"
                  className="press inline-flex h-12 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 text-[0.9rem] font-semibold text-white backdrop-blur-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Bölümler
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2">
              {/* Kullanıcı listeleri: simge ve metin renkleri koyu vitrin için zorlanır. */}
              <div className="flex h-12 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/25 bg-white/10 backdrop-blur-sm [&_button]:h-10 [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-white [&_button:hover]:bg-white/15 sm:flex-none">
                <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} />
              </div>
              <ShareButton title={anime.displayTitle} path={`/anime/${anime.slug}`} />
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
          {/*
           * 2. İzleme durumu — kesintisiz devam için tek satır.
           * Sayaçlar, ilerleme ve sıradaki bölüm aynı yüzeyde; mobilde alt alta.
           */}
          {episodeNumbers.length > 0 || (anime.nextEpisode && anime.nextAiringAt) ? (
            <section
              aria-label="İzleme durumu"
              className="mt-3 flex flex-col gap-2.5 rounded-lg bg-card p-3 ring-1 ring-foreground/8 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"
                >
                  <Play className="size-4 translate-x-px fill-current" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[0.85rem] font-semibold">
                    {isResume
                      ? `${resumeAt.episodeNumber}. bölümde kaldın`
                      : watchedCount > 0
                        ? `${watchedCount} bölüm izlendi`
                        : "Bu yapımı henüz izlemeye başlamadın"}
                  </p>
                  <p className="mt-0.5 text-[0.72rem] text-muted-foreground">
                    {episodeNumbers.length > 0
                      ? `${watchedCount}/${episodeNumbers.length} bölüm · ${remainingCount} kaldı · toplam ${totalHours}`
                      : "Bölüm bilgisi henüz eklenmedi"}
                    {resumeAt?.positionSec ? ` · ${formatWatchTime(resumeAt.positionSec)} kaldığın yer` : ""}
                  </p>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-[16rem]">
                {progressPercent !== null ? (
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label="Kaldığın yer"
                    aria-valuenow={progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${progressPercent}%` }} />
                  </div>
                ) : null}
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
          ) : null}

          {/* 3. Puan ve liste: künyenin hemen altında, iki sütuna girmeden. */}
          <div id="liste" className="scroll-mt-[calc(var(--header-h)+1rem)]">
            <AnimeActions
              animeId={anime.id}
              totalEpisodes={anime.episodes}
              initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
              community={community}
            />
          </div>

          {/* 4. Bölümler: sayfanın kalbi, künyenin hemen ardından. */}
          <section id="bolumler" className="mt-7 scroll-mt-[calc(var(--header-h)+1rem)]">
            <header className="flex items-end justify-between gap-3">
              <h2 className="text-[1.2rem] font-bold tracking-[-0.03em] sm:text-[1.5rem]">Bölümler</h2>
              {episodeNumbers.length > 0 ? (
                <p className="text-[0.74rem] font-semibold tabular-nums text-muted-foreground sm:text-[0.8rem]">
                  <span className="text-primary">{watchedCount}</span> / {episodeNumbers.length} izlendi
                </p>
              ) : null}
            </header>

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
            <p className="mt-2 text-[0.7rem] leading-relaxed text-muted-foreground">
              Altyazı yoksa oynatıcı Türkçe altyazıyı otomatik arar; bulunamazsa video altyazısız açılır.
            </p>
          </section>

          {/* 5. Özet + künye: okuma tek sütunda, künye katlanır panelde. */}
          <section id="ozet" className="mt-8 scroll-mt-[calc(var(--header-h)+1rem)]">
            <h2 className="text-[1.2rem] font-bold tracking-[-0.03em] sm:text-[1.5rem]">Özet</h2>
            {cleanSynopsis ? (
              <>
                <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-muted-foreground text-pretty">
                  {cleanSynopsis}
                </p>
                <p className="mt-1.5 text-[0.7rem] text-muted-foreground">
                  {synopsisIsTurkish ? "Özet metni Türkçeye çevrilmiştir." : "Özet metni AniList'ten alınmıştır."}
                </p>
              </>
            ) : (
              <p className="mt-2 text-[0.9rem] text-muted-foreground">Bu yapım için özet henüz eklenmedi.</p>
            )}

            <details className="group mt-4 border-y border-border">
              <summary className="flex h-12 cursor-pointer list-none items-center justify-between gap-3 text-[0.9rem] font-semibold [&::-webkit-details-marker]:hidden">
                Künye ve türler
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>

              <div className="pb-4">
                {facts.length > 0 ? (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[0.8rem] sm:grid-cols-3">
                    {facts.map((fact) => (
                      <div key={fact.label} className="min-w-0">
                        <dt className="text-[0.68rem] font-medium text-muted-foreground">{fact.label}</dt>
                        <dd className="mt-0.5 font-semibold text-balance">{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                {anime.genres.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {anime.genres.map((genre) => (
                      <Link
                        key={genre}
                        href={`/anime?tur=${encodeURIComponent(genre)}`}
                        className="press inline-flex h-9 items-center rounded-[var(--radius-field)] bg-muted px-2.5 text-[0.78rem] font-medium text-foreground transition-colors hover:bg-secondary"
                      >
                        {labelOf(GENRE_LABELS, genre)}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </details>
          </section>

          {trailerId ? (
            <section id="fragman" className="mt-8 scroll-mt-[calc(var(--header-h)+1rem)]">
              <h2 className="text-[1.2rem] font-bold tracking-[-0.03em] sm:text-[1.5rem]">Fragman</h2>
              <div className="mt-2.5 overflow-hidden rounded-lg bg-card">
                <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
              </div>
            </section>
          ) : null}

          {similar.length > 0 ? (
            <section aria-label="Benzer animeler" className="mt-8 flex flex-col gap-2.5">
              <header className="flex items-baseline justify-between gap-3">
                <h2 className="text-[1.2rem] font-bold tracking-[-0.03em] sm:text-[1.5rem]">Benzer animeler</h2>
                {anime.genres[0] ? (
                  <Link
                    href={`/anime?tur=${encodeURIComponent(anime.genres[0])}`}
                    className="press -mr-1 inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[0.78rem] font-semibold text-muted-foreground hover:text-foreground"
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
          <div id="yorumlar" className="mt-8 scroll-mt-[calc(var(--header-h)+1rem)]">
            <CommentsSection animeId={anime.id} episode={null} />
          </div>
        </div>
      </article>

      <AnimeStickyActions slug={anime.slug} episodeNumber={watchTarget.episodeNumber} isResume={isResume} />
    </>
  );
}
