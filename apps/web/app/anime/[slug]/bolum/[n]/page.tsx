import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, Clock, ListVideo, Play, Subtitles } from "lucide-react";
import { canViewItem, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { and, db, eq, schema } from "@serialanime/db";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { EpisodePlayer } from "@/components/player/EpisodePlayer";
import { ButtonLink, Section } from "@/components/ui/kit";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string; n: string }>;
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
  const { slug, n } = await params;
  const anime = await loadAnime(slug);
  if (!anime || anime.isAdult) return { title: "Bölüm", robots: { index: false, follow: false } };
  return { title: `${anime.displayTitle} — ${n}. Bölüm`, robots: { index: false, follow: false } };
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

  const available = listEpisodeNumbers(anime.episodes, anime.nextEpisode);
  if (available.length > 0 && !available.includes(episodeNumber)) notFound();

  const prev = episodeNumber > 1 ? episodeNumber - 1 : null;
  const next = available.length === 0 || available.includes(episodeNumber + 1) ? episodeNumber + 1 : null;

  // Kaldığı yerden devam (yalnızca oturum açıksa).
  const saved = sessionUser
    ? await db
        .select({ positionSec: schema.watchProgress.positionSec })
        .from(schema.watchProgress)
        .where(
          and(
            eq(schema.watchProgress.userId, sessionUser.id),
            eq(schema.watchProgress.animeId, anime.id),
            eq(schema.watchProgress.episodeNumber, episodeNumber),
          ),
        )
        .limit(1)
        .catch(() => [])
    : [];

  // Poster yalnızca https adres kabul eder; yoksa oynatıcı siyah zeminde açılır.
  const httpsOrNull = (value: string | null | undefined) => (value && value.startsWith("https://") ? value : null);
  const progressLabel = anime.episodes ? `${episodeNumber} / ${anime.episodes}` : String(episodeNumber);

  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-6 py-4 sm:gap-7">
      <nav aria-label="Bölüm gezinmesi" className="flex items-center justify-between gap-3">
        <Link
          href={`/anime/${anime.slug}`}
          className="press group inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-fg"
        >
          <ArrowLeft className="size-4 shrink-0 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
          <span className="line-clamp-1">{anime.displayTitle}</span>
        </Link>
        <span className="shrink-0 rounded-[0.375rem] bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground">
          {progressLabel}. bölüm
        </span>
      </nav>

      <EpisodePlayer
        key={`${anime.id}-${episodeNumber}`}
        animeId={anime.id}
        episodeNumber={episodeNumber}
        title={anime.displayTitle}
        posterUrl={httpsOrNull(anime.bannerUrl) ?? httpsOrNull(anime.coverUrl)}
        signedIn={sessionUser !== null}
        initialPositionSec={saved[0]?.positionSec ?? 0}
      />

      <header className="flex flex-col gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Şimdi oynuyor</p>
          <h1 className="mt-0.5 text-[1.7rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-[2.1rem]">
            {anime.displayTitle}
            <span className="text-muted-foreground"> · {episodeNumber}. bölüm</span>
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {anime.episodes ? (
              <span className="tabular-nums">
                {anime.episodes} bölümden {episodeNumber}.
              </span>
            ) : null}
            {anime.durationMin ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />~{anime.durationMin} dk
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Subtitles className="size-3.5" aria-hidden="true" />
              Türkçe altyazı
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:max-w-xl">
          {prev ? (
            <Link
              href={`/anime/${anime.slug}/bolum/${prev}`}
              className={cn(
                "press group flex min-h-16 items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3",
                "hover:border-line-strong",
              )}
            >
              <span
                className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-field)] bg-surface-2 text-muted-foreground"
                aria-hidden="true"
              >
                <ArrowLeft className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.7rem] text-muted-foreground">Önceki</span>
                <span className="block truncate text-sm font-semibold">{prev}. bölüm</span>
              </span>
            </Link>
          ) : (
            <span className="flex min-h-16 items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line p-3 text-sm text-muted-foreground/70">
              <ArrowLeft className="size-4" aria-hidden="true" />
              İlk bölüm
            </span>
          )}

          {next ? (
            <Link
              href={`/anime/${anime.slug}/bolum/${next}`}
              className="press group flex min-h-16 items-center justify-between gap-3 rounded-[var(--radius-card)] border border-accent/30 bg-accent-soft/60 p-3 hover:border-accent"
            >
              <span className="min-w-0">
                <span className="block text-[0.7rem] font-medium text-accent">Sıradaki</span>
                <span className="block truncate text-sm font-semibold">{next}. bölüm</span>
              </span>
              <span
                className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-field)] bg-accent text-accent-fg"
                aria-hidden="true"
              >
                <Play className="size-4 fill-current" />
              </span>
            </Link>
          ) : (
            <span className="flex min-h-16 items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line p-3 text-sm text-muted-foreground/70">
              Son bölüm
              <ArrowRight className="size-4" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/anime/${anime.slug}#bolumler`}
            className="press inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-field)] border border-line bg-surface px-3 text-sm font-medium text-muted-foreground hover:text-fg"
          >
            <ListVideo className="size-4" aria-hidden="true" />
            Tüm bölümler
          </Link>
          <Link
            href={`/anime/${anime.slug}`}
            className="press inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-field)] px-3 text-sm font-medium text-accent hover:bg-accent-soft"
          >
            Anime sayfası
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <Section id="yorumlar" title="Bölüm yorumları" className="min-w-0">
          <CommentsSection animeId={anime.id} episode={episodeNumber} />
        </Section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
            <div className="flex items-start gap-3">
              <span className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-[0.375rem] bg-surface-2">
                {anime.coverUrl ? (
                  <Image src={anime.coverUrl} alt="" fill unoptimized sizes="56px" className="object-cover" />
                ) : null}
              </span>
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-semibold leading-snug">{anime.displayTitle}</p>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {anime.synopsis?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ") ?? "Bölüm bilgileri"}
                </p>
              </div>
            </div>
            <ButtonLink href={`/anime/${anime.slug}`} variant="secondary" size="sm" className="mt-3 w-full">
              Anime detayı
            </ButtonLink>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Kaynak açılmazsa oynatıcı sıradaki sunucuya geçer. Altyazı yoksa Türkçe altyazı otomatik aranır.
          </p>
        </aside>
      </div>
    </div>
  );
}
