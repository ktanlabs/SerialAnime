import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { Play, Star } from "lucide-react";
import { and, db, desc, eq, schema } from "@serialanime/db";
import {
  EMPTY_LIBRARY_ENTRY,
  FORMAT_LABELS,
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

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">
      {children}
    </span>
  );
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
          .where(
            and(
              eq(schema.watchProgress.userId, sessionUser.id),
              eq(schema.watchProgress.animeId, anime.id),
            ),
          )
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

  const format = labelOf(FORMAT_LABELS, anime.format);
  const status = labelOf(STATUS_LABELS, anime.status);
  const season = labelOf(SEASON_LABELS, anime.season);
  const age = ageLabel({ isAdult: anime.isAdult, malRatingCode: anime.malRatingCode });
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
  const mainStudios = anime.studios.filter((studio) => studio.isMain);
  const studioNames = (mainStudios.length > 0 ? mainStudios : anime.studios).map((studio) => studio.name);
  const trailerId = anime.trailerSite === "youtube" && isSafeYouTubeId(anime.trailerId) ? anime.trailerId : null;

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
    <article className="-mx-4 pb-8">
      <script
        type="application/ld+json"
        // "<" kaçışlanır: JSON içindeki metin </script> ile betikten çıkamaz.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <div
        className="relative h-40 w-full overflow-hidden bg-surface-2 sm:h-56"
        style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
      >
        {anime.bannerUrl ? (
          <Image src={anime.bannerUrl} alt="" fill unoptimized priority sizes="100vw" className="object-cover" />
        ) : null}
      </div>

      <div className="px-4">
        <div className="-mt-16 flex items-end gap-4">
          <div
            className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-[var(--radius-card)] border-2 border-bg bg-surface-2 shadow-float sm:w-36"
            style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
          >
            {anime.coverUrl ? (
              <Image src={anime.coverUrl} alt={`${anime.displayTitle} kapağı`} fill unoptimized priority sizes="144px" className="object-cover" />
            ) : null}
          </div>
          <div className="min-w-0 pb-1">
            {score ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-sm font-bold shadow-sm ring-1 ring-line">
                <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                {score}
                <span className="font-normal text-muted">/ 5 · AniList</span>
              </p>
            ) : null}
          </div>
        </div>

        <h1 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight">{anime.displayTitle}</h1>
        {anime.titleNative || anime.titleRomaji ? (
          <p className="mt-1 text-sm text-muted">
            {[anime.titleRomaji, anime.titleNative].filter((t) => t && t !== anime.displayTitle).join(" · ")}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {format ? <Chip>{format}</Chip> : null}
          {status ? <Chip>{status}</Chip> : null}
          {season && anime.seasonYear ? <Chip>{`${season} ${anime.seasonYear}`}</Chip> : null}
          {anime.episodes ? <Chip>{`${anime.episodes} bölüm`}</Chip> : null}
          {anime.durationMin ? <Chip>{`${anime.durationMin} dk`}</Chip> : null}
          {age ? <Chip>{age}</Chip> : null}
        </div>

        {anime.nextEpisode && anime.nextAiringAt ? (
          <p className="mt-4 rounded-xl bg-accent-soft p-3 text-sm">
            Sıradaki bölüm: <strong>{anime.nextEpisode}. bölüm</strong> ·{" "}
            <LocalTime iso={anime.nextAiringAt.toISOString()} mode="datetime" />
          </p>
        ) : null}

        {resumeAt ? (
          <Link
            href={`/anime/${anime.slug}/bolum/${resumeAt.episodeNumber}`}
            className="accent-gradient mt-4 flex items-center justify-between gap-3 rounded-[var(--radius-card)] px-4 py-3 text-accent-fg shadow-card"
          >
            <span className="flex items-center gap-2 text-sm font-bold">
              <Play className="size-4 fill-current" aria-hidden="true" />
              {resumeAt.positionSec === null
                ? `Sıradaki bölüm: ${resumeAt.episodeNumber}. bölüm`
                : `${resumeAt.episodeNumber}. bölümden devam et`}
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums opacity-90">
              {resumeAt.positionSec === null
                ? "İzle"
                : `Kaldığın yer: ${formatWatchTime(resumeAt.positionSec)}`}
            </span>
          </Link>
        ) : null}

        <div className="mt-5 flex items-start gap-2">
          <div className="flex-1">
            <AnimeActions
              animeId={anime.id}
              totalEpisodes={anime.episodes}
              initialEntry={sessionUser ? (entry ?? EMPTY_LIBRARY_ENTRY) : null}
              community={community}
            />
          </div>
          <div className="shrink-0 rounded-[var(--radius-field)] border border-line bg-surface p-1">
            <AddToListButton animeId={anime.id} signedIn={sessionUser !== null} />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {studioNames.length > 0 ? (
            <>
              <dt className="text-muted">Stüdyo</dt>
              <dd className="font-medium">{studioNames.join(", ")}</dd>
            </>
          ) : null}
          {anime.genres.length > 0 ? (
            <>
              <dt className="text-muted">Türler</dt>
              <dd className="font-medium">{anime.genres.join(", ")}</dd>
            </>
          ) : null}
        </dl>

        {anime.synopsis ? (
          <section className="mt-6" aria-label="Özet">
            <h2 className="font-display text-xl font-semibold">Özet</h2>
            <details className="group mt-2">
              <summary className="cursor-pointer list-none">
                <p className="line-clamp-4 whitespace-pre-line text-[0.95rem] leading-relaxed group-open:hidden">
                  {anime.synopsis}
                </p>
                <span className="mt-1 inline-block text-sm font-semibold text-accent group-open:hidden">Devamını oku</span>
              </summary>
              <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{anime.synopsis}</p>
            </details>
            <p className="mt-2 text-xs text-muted">Özet metni AniList&apos;ten alınmıştır.</p>
          </section>
        ) : null}

        {trailerId ? (
          <section className="mt-6" aria-label="Fragman">
            <h2 className="mb-2 font-display text-xl font-semibold">Fragman</h2>
            <TrailerFacade videoId={trailerId} title={anime.displayTitle} posterUrl={anime.bannerUrl ?? anime.coverUrl} />
          </section>
        ) : null}

        <div className="mt-6 flex flex-col gap-6">
          <EpisodeGrid slug={anime.slug} episodes={episodeNumbers} />
          <CommentsSection animeId={anime.id} episode={null} />
        </div>
      </div>
    </article>
  );
}
