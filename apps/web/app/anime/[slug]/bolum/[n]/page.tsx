import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarDays, Play } from "lucide-react";
import { canViewItem, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { and, asc, db, eq, inArray, lte, schema, sql } from "@serialanime/db";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { EpisodeActions } from "@/components/anime/EpisodeActions";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { EpisodePlayer } from "@/components/player/EpisodePlayer";
import { EpisodeTabs } from "@/components/anime/EpisodeTabs";
import { ButtonLink } from "@/components/ui/kit";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { getEpisodeMediaQuick } from "@/lib/tmdb/episode-media";
import { getSessionUser } from "@/lib/auth/viewer";
import { SITE_NAME } from "@/lib/core/site";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string; n: string }>;
  searchParams?: Promise<{ oda?: string }>;
}

/** Bölüm sayfasında rafın altında listelenen "sıradaki bölüm" sayısı. */
const NEXT_UP_COUNT = 3;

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
  const { slug, n } = await params;
  const anime = await loadAnime(slug);
  if (!anime || anime.isAdult) return { title: "Bölüm", robots: { index: false, follow: false } };
  const title = `${anime.displayTitle} — ${n}. Bölüm`;
  const description = `${anime.displayTitle} ${n}. bölümü SerialAnime'da izle. Kaldığın yerden devam et, oda ile birlikte izle.`;
  const canonical = `/anime/${anime.slug}/bolum/${n}`;
  return {
    title,
    description,
    // Bölüm sayfaları herkese açık içeriktir: yetişkin içerik dışında dizinlenebilir.
    robots: { index: true, follow: true },
    alternates: { canonical },
    openGraph: {
      type: "video.episode",
      siteName: SITE_NAME,
      title,
      description,
      url: canonical,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** "2024-04-06" → "6 Nisan 2024"; geçersiz değerde null. */
function formatAirDate(value: Date | null): string | null {
  if (!value) return null;
  return value.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export default async function EpisodePage({ params }: PageProps) {
  const { slug, n } = await params;
  const episodeNumber = Number(n);
  if (!Number.isInteger(episodeNumber) || episodeNumber < 1) notFound();

  const anime = await loadAnime(slug);
  if (!anime) notFound();

  const sessionUser = await getSessionUser();
  const viewer = sessionUser?.viewer ?? null;
  if (!canViewItem(viewer, { isAdult: anime.isAdult })) {
    return <AgeRestricted signedIn={viewer !== null} />;
  }
  if (anime.slug !== slug) permanentRedirect(`/anime/${anime.slug}/bolum/${episodeNumber}`);

  // Bölüm sayısı bilinmeyen yapımlarda "sıradaki bölüm" sonsuza kadar üretilmesin:
  // yayın takvimine düşmüş en yüksek bölüm numarası üst sınır sayılır.
  const [aired] = await db
    .select({ maxEpisode: sql<number | null>`max(${schema.airingSchedule.episode})` })
    .from(schema.airingSchedule)
    .where(and(eq(schema.airingSchedule.animeId, anime.id), lte(schema.airingSchedule.airingAt, new Date())))
    .catch(() => []);
  const airedMaxRaw = aired?.maxEpisode === null || aired?.maxEpisode === undefined ? null : Number(aired.maxEpisode);
  const airedMax = airedMaxRaw !== null && Number.isFinite(airedMaxRaw) ? airedMaxRaw : null;

  const knownTotal = anime.episodes ?? (anime.nextEpisode !== null ? Math.max(anime.nextEpisode - 1, 1) : airedMax);
  const available = listEpisodeNumbers(knownTotal, null);
  if (available.length > 0 && !available.includes(episodeNumber)) notFound();

  const prev = episodeNumber > 1 ? episodeNumber - 1 : null;
  const next = available.includes(episodeNumber + 1) ? episodeNumber + 1 : null;
  const nextNumbers = available
    .filter((number) => number > episodeNumber)
    .sort((left, right) => left - right)
    .slice(0, NEXT_UP_COUNT);

  // Kaldığı yer + bölüm listesindeki ilerleme (yalnızca oturum açıksa).
  const progressRowsPromise = sessionUser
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
    : Promise.resolve([]);

  const [episodeMediaRow] = await db
    .select({
      title: schema.episodeMedia.title,
      overview: schema.episodeMedia.overview,
      stillUrl: schema.episodeMedia.stillUrl,
    })
    .from(schema.episodeMedia)
    .where(and(eq(schema.episodeMedia.animeId, anime.id), eq(schema.episodeMedia.episode, episodeNumber)))
    .limit(1)
    .catch(() => []);

  const [currentAiring] = await db
    .select({ airingAt: schema.airingSchedule.airingAt })
    .from(schema.airingSchedule)
    .where(
      and(
        eq(schema.airingSchedule.animeId, anime.id),
        eq(schema.airingSchedule.episode, episodeNumber),
        lte(schema.airingSchedule.airingAt, new Date()),
      ),
    )
    .orderBy(asc(schema.airingSchedule.airingAt))
    .limit(1)
    .catch(() => []);

  const [nextMediaRows, nextAiringRows, progressRows] = await Promise.all([
    nextNumbers.length > 0
      ? db
          .select({
            episode: schema.episodeMedia.episode,
            title: schema.episodeMedia.title,
            stillUrl: schema.episodeMedia.stillUrl,
          })
          .from(schema.episodeMedia)
          .where(
            and(
              eq(schema.episodeMedia.animeId, anime.id),
              inArray(schema.episodeMedia.episode, nextNumbers),
            ),
          )
          .catch(() => [])
      : Promise.resolve([]),
    nextNumbers.length > 0
      ? db
          .select({ episode: schema.airingSchedule.episode, airingAt: schema.airingSchedule.airingAt })
          .from(schema.airingSchedule)
          .where(
            and(
              eq(schema.airingSchedule.animeId, anime.id),
              inArray(schema.airingSchedule.episode, nextNumbers),
              lte(schema.airingSchedule.airingAt, new Date()),
            ),
          )
          .orderBy(asc(schema.airingSchedule.airingAt))
          .catch(() => [])
      : Promise.resolve([]),
    progressRowsPromise,
  ]);

  const saved = progressRows.find((row) => row.episodeNumber === episodeNumber) ?? null;
  const watchedEpisodes = progressRows.filter((row) => row.completed).map((row) => row.episodeNumber);
  const progressByEpisode: Record<number, { percent: number; completed: boolean }> = {};
  for (const row of progressRows) {
    const percent = row.durationSec > 0 ? Math.round((row.positionSec / row.durationSec) * 100) : 0;
    progressByEpisode[row.episodeNumber] = { percent, completed: row.completed };
  }

  // Bölüm şeridinde her kartın kendi kapağı ve adı olsun diye tam liste çekilir.
  const episodeMedia = await getEpisodeMediaQuick({
    id: anime.id,
    displayTitle: anime.displayTitle,
    titleEnglish: anime.titleEnglish,
    titleRomaji: anime.titleRomaji,
    titleNative: anime.titleNative,
    seasonYear: anime.seasonYear,
    episodes: anime.episodes,
  })
    .then((result) => result?.entries ?? {})
    .catch(() => ({}));

  const mediaByEpisode = new Map(nextMediaRows.map((row) => [row.episode, row]));
  const airDateByEpisode = new Map<number, Date>();
  for (const row of nextAiringRows) {
    if (!airDateByEpisode.has(row.episode)) airDateByEpisode.set(row.episode, row.airingAt);
  }
  const nextUp = nextNumbers.map((number) => ({
    episode: number,
    title: mediaByEpisode.get(number)?.title?.trim() || null,
    stillUrl: mediaByEpisode.get(number)?.stillUrl ?? null,
    airDate: airDateByEpisode.get(number) ?? null,
    watchedPercent: progressByEpisode[number]?.percent ?? 0,
  }));

  // Poster yalnızca https adres kabul eder; yoksa oynatıcı siyah zeminde açılır.
  const httpsOrNull = (value: string | null | undefined) => (value && value.startsWith("https://") ? value : null);
  const episodeTitle = episodeMediaRow?.title?.trim() || null;
  const episodeOverview = episodeMediaRow?.overview?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;
  const airDate = formatAirDate(currentAiring?.airingAt ?? null);
  const savedPosition = saved?.positionSec ?? 0;
  const savedPercent =
    saved && saved.durationSec > 0 ? Math.min(100, Math.round((saved.positionSec / saved.durationSec) * 100)) : null;

  const commentsTab = (
    <CommentsSection animeId={anime.id} episode={episodeNumber} viewerImage={sessionUser?.image ?? null} />
  );

  const episodesTab = (
    <div className="flex flex-col gap-4">
      <EpisodeGrid
        slug={anime.slug}
        episodes={available}
        focusEpisode={episodeNumber}
        watchedEpisodes={watchedEpisodes}
        progress={progressByEpisode}
        posterUrl={httpsOrNull(anime.bannerUrl) ?? httpsOrNull(anime.coverUrl)}
        posterColor={anime.coverColor}
        episodeMedia={episodeMedia}
        episodeMinutes={anime.durationMin}
      />

      {nextUp.length > 0 ? (
        <section aria-label="Sıradaki bölümler" className="overflow-hidden rounded-surface border bg-card shadow-surface">
          <h2 className="detail-label px-3.5 pt-3 text-[0.65rem]">Sıradaki bölümler</h2>
          <ol className="mt-1 divide-y divide-border">
            {nextUp.map((item) => (
              <li key={item.episode}>
                <Link
                  href={`/anime/${anime.slug}/bolum/${item.episode}`}
                  className="press-flat flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-accent"
                >
                  <span className="w-7 shrink-0 text-center text-[0.8125rem] font-bold tabular-nums text-primary">
                    {item.episode}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold">
                    {item.title ?? `${item.episode}. Bölüm`}
                  </span>
                  <Play className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );

  const detailsTab = (
    <div className="flex flex-col gap-3">
      <section aria-labelledby="bolum-ozet" className="rounded-surface border bg-card p-3.5 shadow-surface">
        <h2 id="bolum-ozet" className="detail-label text-[0.65rem]">
          Bu bölümde
        </h2>
        {episodeOverview ? (
          <p className="mt-1.5 max-w-[62ch] text-[0.9rem] leading-relaxed text-muted-foreground text-pretty">
            {episodeOverview}
          </p>
        ) : (
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Bu bölüm için açıklama henüz eklenmedi.
          </p>
        )}
      </section>

      <section aria-label="Kaynak" className="rounded-surface border bg-card px-3.5 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[0.6rem] font-bold text-primary"
          >
            SA
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] font-semibold">SerialAnime</p>
            <p className="truncate text-[0.6875rem] text-muted-foreground">
              Bölüm {episodeNumber}
              {airDate ? ` · ${airDate}` : ""}
            </p>
          </div>
          <Link
            href={`/anime/${anime.slug}`}
            className="shrink-0 text-[0.6875rem] font-semibold text-primary hover:underline"
          >
            Anime sayfası
          </Link>
        </div>
      </section>

      <section aria-label="Yapım" className="rounded-surface border bg-card p-3.5 shadow-surface">
        <div className="flex items-start gap-3">
          <span className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-control border bg-muted">
            {anime.coverUrl ? (
              <Image src={anime.coverUrl} alt="" fill unoptimized sizes="48px" className="object-cover" />
            ) : null}
          </span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-bold leading-snug tracking-[-0.015em]">{anime.displayTitle}</p>
            {anime.episodes ? (
              <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{anime.episodes} bölüm</p>
            ) : null}
            <ButtonLink href={`/anime/${anime.slug}`} variant="secondary" size="sm" className="mt-2 h-8 rounded-control px-3">
              Anime detayı
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );

  return (
      <div className="page-frame flex w-full flex-col gap-4 py-3 pb-2 sm:gap-5 sm:py-5">
      {/* 1. Oynatıcı: sayfanın tek odak noktası; zemin sade kalır. */}
      <section aria-label="Oynatıcı" className="relative isolate">
        <div>
          <EpisodePlayer
            key={`${anime.id}-${episodeNumber}`}
            animeId={anime.id}
            episodeNumber={episodeNumber}
            title={anime.displayTitle}
            posterUrl={httpsOrNull(anime.bannerUrl) ?? httpsOrNull(anime.coverUrl)}
            signedIn={sessionUser !== null}
            initialPositionSec={savedPosition}
            nextEpisode={next ? { number: next, href: `/anime/${anime.slug}/bolum/${next}` } : null}
            pageHref={`/anime/${anime.slug}/bolum/${episodeNumber}`}
          />
        </div>
      </section>

      {/* 2. Bölüm künyesi: başlık, bölüm adı ve doğrulanabilir meta satırı. */}
      <header className="flex flex-col gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.0625rem] font-bold leading-tight tracking-[-0.015em] text-balance sm:text-xl tv:text-2xl">
            <Link href={`/anime/${anime.slug}`} className="hover:text-primary">
              {anime.displayTitle} {episodeNumber}. Bölüm
            </Link>
          </h1>

          <div className="mt-2 flex items-center gap-2 text-[0.75rem]">
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-[0.6rem] font-bold text-primary ring-1 ring-border"
            >
              SA
            </span>
            <p className="min-w-0 truncate text-muted-foreground">
              <span className="font-semibold text-foreground">SerialAnime</span> tarafından eklendi
            </p>
          </div>

          {episodeTitle ? (
            <p className="mt-2 text-[0.9375rem] font-semibold text-foreground text-pretty">
              {episodeTitle}
            </p>
          ) : null}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] text-muted-foreground">
            {airDate ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {airDate}
              </span>
            ) : null}
            {savedPercent !== null && savedPercent > 0 && savedPercent < 100 ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <span aria-hidden="true" className="h-1.5 w-10 overflow-hidden rounded-full bg-border">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${savedPercent}%` }} />
                </span>
                %{savedPercent} izlendi
              </span>
            ) : null}
          </p>
        </div>

        <EpisodeActions
          animeId={anime.id}
          title={`${anime.displayTitle} ${episodeNumber}. Bölüm`}
          path={`/anime/${anime.slug}/bolum/${episodeNumber}`}
          prevHref={prev ? `/anime/${anime.slug}/bolum/${prev}` : null}
          nextHref={next ? `/anime/${anime.slug}/bolum/${next}` : null}
          animeSlug={anime.slug}
          coverUrl={anime.coverUrl ?? null}
          episodes={anime.episodes ?? null}
          seasonYear={anime.seasonYear ?? null}
        />

      </header>

      <div data-player-hide>
        <EpisodeTabs comments={commentsTab} episodes={episodesTab} details={detailsTab} />
      </div>

      </div>
  );
}
