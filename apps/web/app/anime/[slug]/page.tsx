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
import { SectionBlock } from "@/components/ui/kit";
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
      <article className="pb-24 sm:pb-14">
        {/*
         * Künye — iki katman: görsel zemin, üstünde kimlik ve tek eylem.
         * Mobilde poster yok (afiş zaten ekranı kaplıyor), masaüstünde küçük poster
         * başlığı çapalar. Bölüm bağlantıları vitrinin dışına, içerik şeridine taşındı.
         */}
        <header
          className="relative isolate -mx-4 -mt-4 overflow-hidden bg-card sm:-mx-6 lg:-mx-8"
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
                className="-z-20 object-cover object-[center_25%]"
              />
              <span aria-hidden="true" className="absolute inset-0 -z-10 hero-scrim" />
            </>
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                backgroundImage:
                  "radial-gradient(110% 90% at 18% 10%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.34), transparent 62%), linear-gradient(180deg, var(--bg-deep), var(--background))",
              }}
            />
          )}

          <div className="relative mx-auto w-full max-w-5xl px-4 pt-16 pb-5 sm:px-6 sm:pt-24 sm:pb-8 lg:px-8">
            <div className="flex items-end gap-4 sm:gap-6">
              <div
                className="relative hidden aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-lg bg-muted shadow-2xl ring-1 ring-white/20 sm:block lg:w-32"
                style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
              >
                {anime.coverUrl ? (
                  <Image
                    src={anime.coverUrl}
                    alt={`${anime.displayTitle} kapağı`}
                    fill
                    unoptimized
                    priority
                    sizes="128px"
                    className="object-cover"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                {format || status || age ? (
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.66rem] font-semibold tracking-[0.16em] text-white/70 uppercase">
                    {format ? <span className="text-white">{format}</span> : null}
                    {[status, age]
                      .filter((part): part is string => Boolean(part))
                      .map((part) => (
                        <span key={part} className="inline-flex items-center gap-2">
                          <span className="size-1 rounded-full bg-white/35" aria-hidden="true" />
                          {part}
                        </span>
                      ))}
                  </p>
                ) : null}

                <h1 className="display-title mt-1.5 max-w-[38rem] text-[1.85rem] text-white sm:mt-2 sm:text-[2.9rem] lg:text-[3.4rem]">
                  {anime.displayTitle}
                </h1>
                {anime.titleRomaji || anime.titleNative ? (
                  <p className="mt-1 line-clamp-1 text-[0.82rem] text-white/60">
                    {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.78rem] text-white/70 sm:mt-4">
              {score ? (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-white">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                </span>
              ) : null}
              {[
                anime.episodes ? `${anime.episodes} bölüm` : null,
                anime.durationMin ? `${anime.durationMin} dk` : null,
                season && anime.seasonYear ? `${season} ${anime.seasonYear}` : null,
                studioNames.length > 0 ? studioNames.join(", ") : null,
              ]
                .filter((part): part is string => part !== null)
                .map((part) => (
                  <span key={part} className="inline-flex items-center gap-2.5">
                    <span className="size-1 rounded-full bg-input" aria-hidden="true" />
                    {part}
                  </span>
                ))}
              {community.saveCount > 0 ? (
                <span className="inline-flex items-center gap-2.5">
                  <span className="size-1 rounded-full bg-input" aria-hidden="true" />
                  {community.saveCount} kişi listesinde
                </span>
              ) : null}
            </div>

            {/* Satır sınırı yalnızca `line-clamp` ile: `sm:block` sınıfı display'i ezince
                kırpma kayboluyor ve künye tam İngilizce özetle doluyordu. */}
            {cleanSynopsis ? (
              <p className="mt-2.5 line-clamp-2 max-w-[36rem] text-[0.83rem] leading-relaxed text-white/80 text-pretty sm:mt-3 sm:line-clamp-3 sm:text-[0.92rem]">
                {cleanSynopsis}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-5">
              <Link
                href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 text-[0.92rem] font-bold text-black transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:px-7"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                <span className="truncate">
                  {isResume ? `${resumeAt.episodeNumber}. bölümden devam et` : `${watchTarget.episodeNumber}. bölümü izle`}
                </span>
              </Link>

              <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
                {trailerId ? (
                  <a
                    href="#fragman"
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-white/25 bg-white/10 px-4 text-[0.88rem] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    Fragman
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </a>
                ) : null}
                {/* Kullanıcı listeleri: simge ve metin renkleri koyu vitrin için zorlanır. */}
                <div className="flex h-11 min-w-0 items-center justify-center overflow-hidden rounded-lg border border-white/25 bg-white/10 px-1 backdrop-blur-sm [&_button]:h-9 [&_button]:text-white [&_button:hover]:bg-white/15">
                  <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} />
                </div>
                <ShareButton
                  title={anime.displayTitle}
                  path={`/anime/${anime.slug}`}
                  className="h-11 px-3 sm:px-4"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Bölüm bağlantıları: vitrinin dışında, içerik şeridinin ilk satırı. */}
        <nav
          aria-label="Sayfa bölümleri"
          className="-mx-4 border-b border-border/70 sm:-mx-6 lg:-mx-8"
        >
          <div className="rail mx-auto max-w-5xl gap-1 px-4 sm:px-6 lg:px-8">
            {[
              { href: "#bolumler", label: `Bölümler${episodeNumbers.length > 0 ? ` (${episodeNumbers.length})` : ""}` },
              ...(cleanSynopsis ? [{ href: "#ozet", label: "Özet" }] : []),
              ...(trailerId ? [{ href: "#fragman", label: "Fragman" }] : []),
              { href: "#yorumlar", label: "Yorumlar" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="press inline-flex h-11 shrink-0 items-center border-b-2 border-transparent px-2 text-[0.82rem] font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-2.5"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="pt-4 sm:pt-5">
          {/* Puan ve liste şeridi: künyenin hemen altında, iki sütuna girmeden tam genişlikte. */}
          <div id="liste" className="scroll-mt-[calc(var(--header-h)+1rem)]">
            <AnimeActions
              animeId={anime.id}
              totalEpisodes={anime.episodes}
              initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
              community={community}
            />
          </div>

          {/*
           * İzleme panosu — eskiden ayrı iki bloktu (üç hücreli istatistik şeridi +
           * "sıradaki bölüm" notu). Şimdi tek yüzey: solda sayaçlar, sağda ilerleme,
           * altta yayın satırı. Mobilde sayaçlar üstte, ilerleme tam genişlikte.
           */}
          {episodeNumbers.length > 0 || (anime.nextEpisode && anime.nextAiringAt) ? (
            <section
              aria-label="İzleme durumu"
              className="mt-3 rounded-[var(--radius-xl)] bg-card p-3.5 ring-1 ring-foreground/8 sm:mt-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
                {episodeNumbers.length > 0 ? (
                  <dl className="flex items-end gap-6 sm:gap-9">
                    <div>
                      <dt className="text-[0.68rem] text-muted-foreground">İzlenen</dt>
                      <dd className="mt-0.5 text-xl font-semibold tabular-nums sm:text-2xl">
                        {watchedCount}
                        <span className="text-sm font-normal text-muted-foreground"> / {episodeNumbers.length}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.68rem] text-muted-foreground">Kalan</dt>
                      <dd className="mt-0.5 text-xl font-semibold tabular-nums sm:text-2xl">{remainingCount}</dd>
                    </div>
                    <div>
                      <dt className="text-[0.68rem] text-muted-foreground">Toplam süre</dt>
                      <dd className="mt-0.5 text-xl font-semibold tabular-nums sm:text-2xl">{totalHours}</dd>
                    </div>
                  </dl>
                ) : null}

                <div className="flex min-w-0 flex-1 basis-full flex-col gap-1 sm:basis-52">
                  {progressPercent !== null ? (
                    <>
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
                      <p className="text-[0.72rem] text-muted-foreground">
                        %{progressPercent} izlendi
                        {resumeAt?.positionSec ? ` · ${formatWatchTime(resumeAt.positionSec)} kaldığın yer` : ""}
                      </p>
                    </>
                  ) : (
                    <p className="text-[0.72rem] text-muted-foreground">
                      {watchedCount > 0 ? `${watchedCount} bölüm bitirildi` : "Bu yapımı henüz izlemeye başlamadın"}
                    </p>
                  )}
                </div>
              </div>

              {anime.nextEpisode && anime.nextAiringAt ? (
                <p className="mt-3 flex items-start gap-2.5 border-t border-border/70 pt-3 text-[0.82rem] sm:text-sm">
                  <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    Sıradaki bölüm: <strong className="font-semibold">{anime.nextEpisode}. bölüm</strong> ·{" "}
                    <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
                  </span>
                </p>
              ) : null}
            </section>
          ) : null}

          <div className="mt-7 grid gap-7 sm:mt-9 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-10">
            {/* Ana sütun: önce izle, sonra oku. */}
            <div className="flex min-w-0 flex-col gap-8">
              <SectionBlock
                id="bolumler"
                title="Bölümler"
                hint={episodeNumbers.length > 0 ? `${episodeNumbers.length} bölüm` : undefined}
                action={
                  resumeAt ? (
                    <Link
                      href={`/anime/${anime.slug}/bolum/${resumeAt.episodeNumber}`}
                      className="press -mr-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Play className="size-3.5 fill-current" aria-hidden="true" />
                      {resumeAt.episodeNumber}. bölümden devam et
                    </Link>
                  ) : null
                }
                className="scroll-mt-[calc(var(--header-h)+1rem)]"
              >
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
                <p className="mt-3 text-[0.72rem] leading-relaxed text-muted-foreground">
                  Altyazı yoksa oynatıcı Türkçe altyazıyı otomatik arar; bulunamazsa video altyazısız açılır.
                </p>
              </SectionBlock>

              {cleanSynopsis ? (
                <SectionBlock
                  id="ozet"
                  title="Özet"
                  className="scroll-mt-[calc(var(--header-h)+1rem)]"
                >
                  <div className="max-w-2xl">
                    <details className="group">
                      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                        <p className="line-clamp-4 text-[0.93rem] leading-relaxed text-muted-foreground text-pretty group-open:hidden">
                          {cleanSynopsis}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary group-open:hidden">
                          Devamını oku <ChevronRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </summary>
                      <p className="text-[0.93rem] leading-relaxed text-pretty">{cleanSynopsis}</p>
                      <span className="mt-2 hidden items-center gap-1 text-sm font-semibold text-muted-foreground group-open:inline-flex">
                        Daralt
                        <ChevronRight className="size-3.5 -rotate-90" aria-hidden="true" />
                      </span>
                    </details>
                    <p className="mt-2 text-[0.7rem] text-muted-foreground">
                      {synopsisIsTurkish ? "Özet metni Türkçeye çevrilmiştir." : "Özet metni AniList'ten alınmıştır."}
                    </p>
                  </div>
                </SectionBlock>
              ) : null}

              {trailerId ? (
                <SectionBlock
                  id="fragman"
                  title="Fragman"
                  className="scroll-mt-[calc(var(--header-h)+1rem)]"
                >
                  <div className="overflow-hidden rounded-[var(--radius-xl)] bg-card">
                    <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
                  </div>
                </SectionBlock>
              ) : null}
            </div>

            {/* Yan sütun: künye ve türler tek panelde; mobilde bölümlerin ardından gelir. */}
            <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <section
                aria-label="Künye ve türler"
                className="overflow-hidden rounded-[var(--radius-xl)] bg-card ring-1 ring-foreground/8"
              >
                <div className="p-3.5 sm:p-5">
                  <h2 className="text-[0.92rem] font-semibold tracking-[-0.01em]">Künye</h2>
                  {facts.length > 0 ? (
                    <dl className="mt-2 divide-y divide-border/70 text-[0.82rem] sm:text-sm">
                      {facts.map((fact) => (
                        <div key={fact.label} className="flex items-start justify-between gap-3 py-1.5 sm:py-2">
                          <dt className="shrink-0 text-muted-foreground">{fact.label}</dt>
                          <dd className="min-w-0 text-right font-medium text-balance">{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>

                {anime.genres.length > 0 ? (
                  <div className="border-t border-border/70 p-3.5 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[0.92rem] font-semibold tracking-[-0.01em]">Türler</h3>
                      <Link
                        href="/anime"
                        className="press inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        Katalog
                        <ChevronRight className="size-3" aria-hidden="true" />
                      </Link>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {anime.genres.map((genre) => (
                        <Link
                          key={genre}
                          href={`/anime?tur=${encodeURIComponent(genre)}`}
                          className="press inline-flex h-8 items-center rounded-[var(--radius-field)] bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                        >
                          {labelOf(GENRE_LABELS, genre)}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            </aside>
          </div>

          {/* Yorumlar iki sütunun altında, tam genişlikte: okuma akışı bölünmez. */}
          <div id="yorumlar" className="mt-10 scroll-mt-[calc(var(--header-h)+1rem)]">
            <CommentsSection animeId={anime.id} episode={null} />
          </div>
        </div>

        {similar.length > 0 ? (
          <SectionBlock
            title="Benzer animeler"
            action={
              anime.genres[0] ? (
                <Link
                  href={`/anime?tur=${encodeURIComponent(anime.genres[0])}`}
                  className="press -mr-1 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  Tümü
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : null
            }
            className="mt-10"
          >
            <RailScroller label="Benzer animeler">
              {similar.map((item) => (
                <li key={item.id} className="shrink-0">
                  <AnimeCard anime={item} />
                </li>
              ))}
            </RailScroller>
          </SectionBlock>
        ) : null}
      </article>

      <AnimeStickyActions slug={anime.slug} episodeNumber={watchTarget.episodeNumber} isResume={isResume} />
    </>
  );
}
