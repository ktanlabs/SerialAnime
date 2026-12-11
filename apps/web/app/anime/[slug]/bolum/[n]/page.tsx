import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Clock, ListVideo, MessageSquare, Play } from "lucide-react";
import { canViewItem, FORMAT_LABELS, labelOf, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { and, asc, db, eq, inArray, lte, schema, sql } from "@serialanime/db";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { EpisodeActions } from "@/components/anime/EpisodeActions";
import { EpisodeGrid } from "@/components/anime/EpisodeGrid";
import { LocalTime } from "@/components/calendar/LocalTime";
import { EpisodePlayer } from "@/components/player/EpisodePlayer";
import { ButtonLink } from "@/components/ui/kit";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string; n: string }>;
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
  return { title: `${anime.displayTitle} — ${n}. Bölüm`, robots: { index: false, follow: false } };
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
  const progressLabel = anime.episodes ? `${episodeNumber} / ${anime.episodes}` : String(episodeNumber);
  const formatLabel = labelOf(FORMAT_LABELS, anime.format);
  const savedPosition = saved?.positionSec ?? 0;
  const savedPercent =
    saved && saved.durationSec > 0 ? Math.min(100, Math.round((saved.positionSec / saved.durationSec) * 100)) : null;

  return (
    <div className="page-frame flex w-full flex-col gap-5 py-4 pb-2 sm:gap-6 sm:py-6">
      {/* 1. Oynatıcı: sayfanın tek odak noktası; zemin sade kalır. */}
      <section aria-label="Oynatıcı" className="relative isolate">
        <nav aria-label="Bölüm gezinmesi" className="mb-2.5 flex items-center justify-between gap-3">
          <Link
            href={`/anime/${anime.slug}`}
            className="press group inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4 shrink-0 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            <span className="line-clamp-1">{anime.displayTitle}</span>
          </Link>
        </nav>

        <div className="-mx-(--page-gutter) sm:mx-0">
          <EpisodePlayer
            key={`${anime.id}-${episodeNumber}`}
            animeId={anime.id}
            episodeNumber={episodeNumber}
            title={anime.displayTitle}
            posterUrl={httpsOrNull(anime.bannerUrl) ?? httpsOrNull(anime.coverUrl)}
            signedIn={sessionUser !== null}
            initialPositionSec={savedPosition}
            nextEpisode={next ? { number: next, href: `/anime/${anime.slug}/bolum/${next}` } : null}
            prevEpisode={prev ? { number: prev, href: `/anime/${anime.slug}/bolum/${prev}` } : null}
          />
        </div>
      </section>

      {/* 2. Bölüm künyesi: başlık, bölüm adı ve doğrulanabilir meta satırı. */}
      <header className="flex flex-col gap-3">
        <div className="min-w-0">
          <h1 className="font-secondary text-[1.25rem] font-bold leading-tight tracking-[-0.02em] text-balance sm:text-2xl">
            <Link href={`/anime/${anime.slug}`} className="hover:text-primary">
              {anime.displayTitle} {episodeNumber}. Bölüm
            </Link>
          </h1>

          <div className="mt-2.5 flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-[0.7rem] font-bold text-primary ring-1 ring-border"
            >
              SA
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">SerialAnime</p>
              <p className="text-xs text-muted-foreground">Tarafından eklendi</p>
            </div>
          </div>

          {episodeTitle ? (
            <p className="mt-2 text-[0.9375rem] font-semibold text-foreground text-pretty">
              {episodeTitle}
            </p>
          ) : null}
          {formatLabel ? <p className="mt-1 text-xs text-muted-foreground">{formatLabel}</p> : null}

          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] text-muted-foreground">
            {airDate ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {airDate}
              </span>
            ) : null}
            {anime.durationMin ? (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="size-3.5" aria-hidden="true" />~{anime.durationMin} dk
              </span>
            ) : null}
            {anime.episodes ? (
              <span className="tabular-nums">{anime.episodes} bölümün {episodeNumber}.</span>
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
        />

        <nav
          aria-label="Bölüm bölümleri"
          className="-mx-(--page-gutter) flex items-center gap-6 overflow-x-auto border-b px-(--page-gutter) no-scrollbar"
        >
          <Link
            href="#yorumlar"
            className="shrink-0 border-b-2 border-primary pb-2.5 text-[0.9375rem] font-semibold text-foreground"
          >
            Yorumlar
          </Link>
          <Link
            href="#bolumler"
            className="shrink-0 border-b-2 border-transparent pb-2.5 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            Bölümler {anime.episodes ? <span className="text-muted-foreground">{anime.episodes}</span> : null}
          </Link>
          <Link
            href="#detaylar"
            className="shrink-0 border-b-2 border-transparent pb-2.5 text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground"
          >
            Detaylar
          </Link>
        </nav>
      </header>

      {/* 3. İçerik + yan panel. */}
      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8">
        <div className="min-w-0 flex flex-col gap-4">
          <section aria-label="Kaynak" className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">SerialAnime</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Bölüm {episodeNumber}
                  {airDate ? ` · ${airDate}` : ""}
                  {anime.durationMin ? ` · ~${anime.durationMin} dk` : ""}
                </p>
              </div>
              <Link
                href={`/anime/${anime.slug}`}
                className="shrink-0 text-xs font-semibold text-primary hover:underline"
              >
                Anime sayfası
              </Link>
            </div>
          </section>

          <section
            id="detaylar"
            aria-labelledby="bolum-ozet"
            className="scroll-mt-24 rounded-xl border bg-card p-4"
          >
            <h2 id="bolum-ozet" className="detail-label">
              Bu bölümde
            </h2>
            {episodeOverview ? (
              <p className="mt-1.5 max-w-[68ch] text-[0.95rem] leading-7 text-muted-foreground text-pretty">
                {episodeOverview}
              </p>
            ) : (
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Bu bölüm için açıklama henüz eklenmedi. Özet, bölüm künyesi eklendiğinde burada görünür.
              </p>
            )}
          </section>

          <div id="yorumlar" className="min-w-0 scroll-mt-24">
            <CommentsSection animeId={anime.id} episode={episodeNumber} viewerImage={sessionUser?.image ?? null} />
          </div>
        </div>

        <aside aria-label="Yapım ve sıradaki bölümler" className="flex min-w-0 flex-col gap-3">
          <div className="rounded-surface border bg-card p-3.5 shadow-surface">
            <div className="flex items-start gap-3">
              <span className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-control border bg-muted">
                {anime.coverUrl ? (
                  <Image src={anime.coverUrl} alt="" fill unoptimized sizes="56px" className="object-cover" />
                ) : null}
              </span>
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-bold leading-snug tracking-[-0.015em]">{anime.displayTitle}</p>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {anime.synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ") ?? "Künye bilgisi henüz eklenmedi."}
                </p>
              </div>
            </div>
            <ButtonLink href={`/anime/${anime.slug}`} variant="secondary" size="sm" className="mt-3 w-full">
              Anime detayı
            </ButtonLink>
          </div>

          {nextUp.length > 0 ? (
            <section aria-labelledby="siradaki-bolumler" className="overflow-hidden rounded-surface border bg-card shadow-surface">
              <h2 id="siradaki-bolumler" className="detail-label px-3.5 pt-3.5">
                Sıradaki bölümler
              </h2>
              <ol className="mt-1.5 divide-y divide-border">
                {nextUp.map((item) => (
                  <li key={item.episode}>
                    <Link
                      href={`/anime/${anime.slug}/bolum/${item.episode}`}
                      className="press group flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-control border bg-muted">
                        {(item.stillUrl ?? httpsOrNull(anime.coverUrl)) ? (
                          <Image
                            src={(item.stillUrl ?? httpsOrNull(anime.coverUrl)) as string}
                            alt=""
                            fill
                            unoptimized
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : null}
                        {item.watchedPercent > 0 && item.watchedPercent < 100 ? (
                          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-white/30">
                            <span className="block h-full bg-white" style={{ width: `${item.watchedPercent}%` }} />
                          </span>
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-[0.8125rem] font-semibold">
                          {item.episode}. {item.title ?? "Bölüm"}
                        </span>
                        <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground">
                          {item.airDate ? (
                            <LocalTime iso={item.airDate.toISOString()} mode="datetime" />
                          ) : (
                            "Yayın tarihi bilinmiyor"
                          )}
                        </span>
                      </span>
                      <Play
                        className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <p className="px-1 text-[0.6875rem] leading-relaxed text-muted-foreground">
            Kaynak açılmazsa oynatıcı sıradaki sunucuya geçer. Türkçe altyazı oynatıcı tarafından aranır; bulunamazsa
            altyazısız oynatılır.
          </p>
        </aside>
      </div>

      {/* 4. Tüm bölümler: aynı raf bileşeni, bu bölümün aralığı açık gelir. */}
      <div id="bolumler" className="mt-1 scroll-mt-[calc(var(--header-h)+3.5rem)]">
        <EpisodeGrid
          slug={anime.slug}
          episodes={available}
          focusEpisode={episodeNumber}
          watchedEpisodes={watchedEpisodes}
          posterUrl={anime.bannerUrl ?? anime.coverUrl}
          posterColor={anime.coverColor}
          progress={progressByEpisode}
          episodeMinutes={anime.durationMin}
        />
      </div>
    </div>
  );
}
