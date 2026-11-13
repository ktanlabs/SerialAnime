import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { Building2, CalendarDays, ChevronRight, Clock, Layers, Play, ShieldAlert, Star } from "lucide-react";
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
import { CommentsSection } from "@/components/anime/CommentsSection";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { TrailerFacade } from "@/components/anime/TrailerFacade";
import { LocalTime } from "@/components/calendar/LocalTime";
import { Panel } from "@/components/ui/kit";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { getCommunityStats, getLibraryEntry } from "@/lib/library/library";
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

  const description = anime.synopsis?.replace(/\s+/g, " ").slice(0, 160) ?? `${anime.displayTitle} — ${SITE_NAME}`;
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

function Fact({ icon: Icon, label, value }: { icon: typeof Star; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-2.5 shadow-sm">
      <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</span>
        <span className="block truncate text-sm font-semibold">{value}</span>
      </span>
    </div>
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

  // Etkileşim verisi alınamazsa sayfa yine açılır (boş/varsayılan değerlerle).
  const [entry, community, lastWatched] = await Promise.all([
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
  ]);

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
  const startDate = formatDate(anime.startDate);
  const backdrop = anime.bannerUrl ?? anime.coverUrl;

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
    <article className="-mx-4 pb-10">
      <script
        type="application/ld+json"
        // "<" kaçışlanır: JSON içindeki metin </script> ile betikten çıkamaz.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Kahraman alanı: kapak/banner bulanık zemin + üzerine yerleşen poster ve başlık */}
      <div className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10" style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}>
          {backdrop ? (
            <Image
              src={backdrop}
              alt=""
              fill
              unoptimized
              priority
              sizes="100vw"
              className="scale-110 object-cover object-center opacity-40 blur-xl"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/70 to-bg" />
        </div>

        <div className="flex items-end gap-4 px-4 pb-2 pt-10 sm:gap-5 sm:pt-16">
          <div
            className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-[var(--radius-card)] shadow-float ring-1 ring-line sm:w-32"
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

          <div className="min-w-0 flex-1 pb-1">
            {format ? <p className="eyebrow">{format}</p> : null}
            <h1 className="mt-0.5 font-display text-[1.75rem] font-bold leading-tight tracking-tight sm:text-4xl">
              {anime.displayTitle}
            </h1>
            {anime.titleRomaji || anime.titleNative ? (
              <p className="mt-1 line-clamp-2 text-sm text-muted">
                {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
              </p>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {score ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-sm font-bold shadow-sm ring-1 ring-line">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score}
                  <span className="font-normal text-muted">/ 5</span>
                </span>
              ) : null}
              {status ? (
                <span className="rounded-full bg-surface/80 px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-line">{status}</span>
              ) : null}
              {age ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface/80 px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-line">
                  <ShieldAlert className="size-3" aria-hidden="true" />
                  {age}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8 lg:gap-y-6">
        {/* Ana sütun — izleme çağrısı ve özet bilgi */}
        <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <Link
            href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
            className="accent-gradient group relative flex flex-col gap-3 overflow-hidden rounded-[var(--radius-card)] px-4 py-4 text-accent-fg shadow-card transition-transform active:scale-[0.995]"
          >
            <span className="flex items-center gap-3.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-fg/15 backdrop-blur-sm transition-transform group-hover:scale-105" aria-hidden="true">
                <Play className="size-5 fill-current" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-[0.08em] opacity-80">
                  {isResume ? "Kaldığın yerden" : "Hemen başla"}
                </span>
                <span className="mt-0.5 block font-display text-[1.05rem] font-bold leading-tight">
                  {isResume ? `${resumeAt.episodeNumber}. bölümden devam et` : `${watchTarget.episodeNumber}. bölümü izle`}
                </span>
                <span className="mt-1 block text-sm opacity-90">
                  {isResume && resumeAt.positionSec !== null
                    ? `${formatWatchTime(resumeAt.positionSec)} kaldığın yer · ${resumeAt.episodeNumber}. bölüm`
                    : anime.durationMin
                      ? `~${anime.durationMin} dk · Türkçe altyazılı`
                      : "Oynatıcıda aç"}
                </span>
              </span>
              <ChevronRight
                className="size-5 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>

            {progressPercent !== null ? (
              <span className="block">
                <span className="block h-1.5 overflow-hidden rounded-full bg-accent-fg/20" role="presentation">
                  <span className="block h-full rounded-full bg-accent-fg" style={{ width: `${progressPercent}%` }} />
                </span>
                <span className="mt-1.5 block text-xs opacity-90">Bu bölümün %{progressPercent} kadarını izledin.</span>
              </span>
            ) : null}
          </Link>

          {anime.nextEpisode && anime.nextAiringAt ? (
            <div className="flex items-center gap-2.5 rounded-[var(--radius-card)] border border-accent/25 bg-accent-soft/60 px-3.5 py-3 text-sm">
              <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <p>
                Sıradaki bölüm: <strong>{anime.nextEpisode}. bölüm</strong> ·{" "}
                <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {score ? <Fact icon={Star} label="Puan" value={`${score} / 5`} /> : null}
            {anime.episodes ? <Fact icon={Layers} label="Bölüm" value={String(anime.episodes)} /> : null}
            {anime.durationMin ? <Fact icon={Clock} label="Süre" value={`${anime.durationMin} dk`} /> : null}
            {season && anime.seasonYear ? <Fact icon={CalendarDays} label="Sezon" value={`${season} ${anime.seasonYear}`} /> : null}
          </div>
        </div>

        {/* Yan sütun — eylemler, bilgi, listeye ekleme (geniş ekranda yapışkan) */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <AnimeActions
            animeId={anime.id}
            totalEpisodes={anime.episodes}
            initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
            community={community}
          />

          <div className="flex items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-2">
            <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} />
            <p className="pr-2 text-xs text-muted">Kendi listelerine ekle</p>
          </div>

          <Panel tone="sunken" className="text-sm">
            <dl className="flex flex-col gap-3">
              {studioNames.length > 0 ? (
                <div className="flex gap-3">
                  <dt className="flex w-24 shrink-0 items-center gap-1.5 text-muted">
                    <Building2 className="size-3.5" aria-hidden="true" />
                    Stüdyo
                  </dt>
                  <dd className="font-medium">{studioNames.join(", ")}</dd>
                </div>
              ) : null}
              {startDate ? (
                <div className="flex gap-3">
                  <dt className="flex w-24 shrink-0 items-center gap-1.5 text-muted">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    Yayın
                  </dt>
                  <dd className="font-medium">{startDate}</dd>
                </div>
              ) : null}
              {anime.genres.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <dt className="text-muted">Türler</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {anime.genres.map((genre) => (
                      <Link
                        key={genre}
                        href={`/anime?tur=${encodeURIComponent(genre)}`}
                        className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
                      >
                        {labelOf(GENRE_LABELS, genre)}
                      </Link>
                    ))}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Panel>
        </aside>

        {/* Ana sütun — özet, bölümler, fragman, yorumlar */}
        <div className="flex flex-col gap-6 lg:col-start-1 lg:row-start-2">
          {anime.synopsis ? (
            <section aria-label="Özet" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
              <h2 className="font-display text-lg font-bold tracking-tight">Özet</h2>
              <details className="group mt-2">
                <summary className="cursor-pointer list-none">
                  <p className="line-clamp-4 whitespace-pre-line text-[0.95rem] leading-relaxed text-muted group-open:hidden">
                    {anime.synopsis}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-accent group-open:hidden">
                    Devamını oku
                  </span>
                </summary>
                <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{anime.synopsis}</p>
              </details>
              <p className="mt-2 text-[0.7rem] text-muted">Özet metni AniList&apos;ten alınmıştır.</p>
            </section>
          ) : null}

          <EpisodeGrid slug={anime.slug} episodes={episodeNumbers} resumeEpisode={resumeAt?.episodeNumber ?? null} />

          {trailerId ? (
            <section aria-label="Fragman" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
              <h2 className="mb-2 font-display text-lg font-bold tracking-tight">Fragman</h2>
              <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
            </section>
          ) : null}

          <CommentsSection animeId={anime.id} episode={null} />
        </div>
      </div>
    </article>
  );
}
