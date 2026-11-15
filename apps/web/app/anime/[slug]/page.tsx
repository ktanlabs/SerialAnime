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
    <article className="pb-12">
      <script
        type="application/ld+json"
        // "<" kaçışlanır: JSON içindeki metin </script> ile betikten çıkamaz.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <header className="-mx-4 border-b border-line bg-surface lg:-mx-8">
        <div className="flex flex-col gap-4 px-4 py-5 sm:flex-row sm:gap-6 sm:py-7 lg:px-8">
          <div
            className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2 sm:w-32 lg:w-36"
            style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
          >
            {anime.coverUrl ? (
              <Image
                src={anime.coverUrl}
                alt={`${anime.displayTitle} kapağı`}
                fill
                unoptimized
                priority
                sizes="144px"
                className="object-cover"
              />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {format ? <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium text-muted">{format}</span> : null}
              {status ? <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium text-muted">{status}</span> : null}
              {age ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium text-muted">
                  <ShieldAlert className="size-3" aria-hidden="true" />
                  {age}
                </span>
              ) : null}
            </div>

            <h1 className="mt-2 max-w-3xl text-[1.6rem] leading-tight tracking-[-0.03em] sm:text-[2.1rem]">
              {anime.displayTitle}
            </h1>
            {anime.titleRomaji || anime.titleNative ? (
              <p className="mt-1 line-clamp-1 text-sm text-muted">
                {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
              </p>
            ) : null}

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
              {score ? (
                <span className="inline-flex items-center gap-1 font-medium text-fg">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  {score} / 5
                </span>
              ) : null}
              {anime.episodes ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  {anime.episodes} bölüm
                </span>
              ) : null}
              {anime.durationMin ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  {anime.durationMin} dk
                </span>
              ) : null}
              {season && anime.seasonYear ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  {season} {anime.seasonYear}
                </span>
              ) : null}
              {studioNames.length > 0 ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  {studioNames.join(", ")}
                </span>
              ) : null}
            </div>

            {anime.synopsis ? (
              <p className="mt-2.5 hidden max-w-2xl text-sm leading-relaxed text-muted sm:line-clamp-2 sm:block">
                {anime.synopsis.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={`/anime/${anime.slug}/bolum/${watchTarget.episodeNumber}`}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-field)] bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                {isResume ? `${resumeAt.episodeNumber}. bölümden devam et` : `${watchTarget.episodeNumber}. bölümü izle`}
              </Link>
              {trailerId ? (
                <a
                  href="#fragman"
                  className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-field)] border border-line px-3.5 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
                >
                  Fragman
                  <ChevronRight className="size-4" aria-hidden="true" />
                </a>
              ) : null}
            </div>

            {progressPercent !== null ? (
              <div className="mt-3 flex max-w-sm items-center gap-2 text-xs text-muted">
                <span className="block h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${progressPercent}%` }} />
                </span>
                %{progressPercent} izlendi
                {resumeAt?.positionSec ? ` · ${formatWatchTime(resumeAt.positionSec)} kaldığın yer` : ""}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mt-5 flex flex-col gap-5">
        <nav aria-label="Sayfa bölümleri" className="rail -mx-4 gap-0 border-b border-line px-4 lg:-mx-8 lg:px-8">
          <a href="#ozet" className="relative flex h-10 shrink-0 items-center px-3 text-sm font-semibold text-fg first:pl-0">
            Genel bakış
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" aria-hidden="true" />
          </a>
          <a href="#bolumler" className="flex h-10 shrink-0 items-center px-3 text-sm font-medium text-muted transition-colors hover:text-fg">
            Bölümler
          </a>
          {trailerId ? (
            <a href="#fragman" className="flex h-10 shrink-0 items-center px-3 text-sm font-medium text-muted transition-colors hover:text-fg">
              Fragman
            </a>
          ) : null}
          <a href="#yorumlar" className="flex h-10 shrink-0 items-center px-3 text-sm font-medium text-muted transition-colors hover:text-fg">
            Yorumlar
          </a>
        </nav>


        {anime.nextEpisode && anime.nextAiringAt ? (
          <div className="flex items-center gap-2.5 rounded-[var(--radius-card)] border border-accent/25 bg-accent-soft/60 px-3.5 py-3 text-sm">
            <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <p>
              Sıradaki bölüm: <strong>{anime.nextEpisode}. bölüm</strong> ·{" "}
              <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
            </p>
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-7">
          {/* Ana sütun */}
          <div className="flex min-w-0 flex-col gap-4">
            {anime.synopsis ? (
              <section
                id="ozet"
                aria-label="Özet"
                className="scroll-mt-[calc(var(--header-h)+1rem)] rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5"
              >
                <h2 className="text-lg font-semibold tracking-tight">Özet</h2>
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
              <section
                id="fragman"
                aria-label="Fragman"
                className="scroll-mt-[calc(var(--header-h)+1rem)] rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5"
              >
                <h2 className="mb-2 text-lg font-semibold tracking-tight">Fragman</h2>
                <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
              </section>
            ) : null}

            <section
              id="yorumlar"
              aria-label="Yorumlar"
              className="scroll-mt-[calc(var(--header-h)+1rem)] rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5"
            >
              <CommentsSection animeId={anime.id} episode={null} />
            </section>
          </div>

          {/* Yan sütun */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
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

            <div className="grid grid-cols-2 gap-2">
              {score ? <Fact icon={Star} label="Puan" value={`${score} / 5`} /> : null}
              {anime.episodes ? <Fact icon={Layers} label="Bölüm" value={String(anime.episodes)} /> : null}
              {anime.durationMin ? <Fact icon={Clock} label="Süre" value={`${anime.durationMin} dk`} /> : null}
              {season && anime.seasonYear ? <Fact icon={CalendarDays} label="Sezon" value={`${season} ${anime.seasonYear}`} /> : null}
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
                          className="rounded-md border border-line px-2 py-0.5 text-xs font-medium text-fg transition-colors hover:border-accent hover:text-accent"
                        >
                          {labelOf(GENRE_LABELS, genre)}
                        </Link>
                      ))}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </Panel>

            <p className="rounded-[var(--radius-card)] border border-dashed border-line px-3.5 py-3 text-xs leading-relaxed text-muted">
              Altyazı yoksa oynatıcı Türkçe altyazıyı otomatik arar; bulunamazsa video altyazısız açılır.
            </p>
          </aside>
        </div>
      </div>
    </article>
  );
}
