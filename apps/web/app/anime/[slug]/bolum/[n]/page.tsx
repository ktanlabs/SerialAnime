import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Play } from "lucide-react";
import { canViewItem, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { and, db, eq, schema } from "@serialanime/db";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { VidriftPlayer } from "@/components/player/VidriftPlayer";
import { ButtonLink } from "@/components/ui/kit";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { SITE_URL } from "@/lib/core/site";
import { getSessionUser } from "@/lib/auth/viewer";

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

  // Oynatıcı yalnızca https adres kabul eder; yoksa kendi görselini kullanır.
  const httpsOrNull = (value: string | null | undefined) => (value && value.startsWith("https://") ? value : null);
  const siteIconUrl = httpsOrNull(`${SITE_URL}/icons/icon-192.png`);

  return (
    <div className="flex flex-col gap-5 py-4">
      <nav aria-label="Bölüm gezinmesi" className="flex items-center justify-between gap-3">
        <Link
          href={`/anime/${anime.slug}`}
          className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
          <span className="line-clamp-1">{anime.displayTitle}</span>
        </Link>
        <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs font-bold tabular-nums text-muted">
          {episodeNumber}. bölüm{anime.episodes ? ` / ${anime.episodes}` : ""}
        </span>
      </nav>

      <div className="-mx-4 overflow-hidden border-y border-line bg-black sm:mx-0 sm:rounded-[var(--radius-card)] sm:border">
        <VidriftPlayer
          animeId={anime.id}
          anilistId={anime.anilistId}
          episodeNumber={episodeNumber}
          title={anime.displayTitle}
          posterUrl={httpsOrNull(anime.bannerUrl) ?? httpsOrNull(anime.coverUrl)}
          logoUrl={siteIconUrl}
          signedIn={sessionUser !== null}
          initialPositionSec={saved[0]?.positionSec ?? 0}
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Şimdi oynuyor</p>
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight">
            {anime.displayTitle}
            <span className="text-muted"> · {episodeNumber}. bölüm</span>
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {prev ? (
            <ButtonLink
              href={`/anime/${anime.slug}/bolum/${prev}`}
              variant="secondary"
              size="sm"
              icon={ArrowLeft}
            >
              Önceki
            </ButtonLink>
          ) : (
            <span className="inline-flex h-9 items-center rounded-full border border-line px-3.5 text-sm font-semibold text-muted opacity-40">
              Önceki
            </span>
          )}
          {next ? (
            <ButtonLink href={`/anime/${anime.slug}/bolum/${next}`} size="sm" icon={Play}>
              Sonraki bölüm
            </ButtonLink>
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-sm font-semibold text-muted opacity-40">
              Son bölüm
            </span>
          )}
        </div>
      </div>

      <Link
        href={`/anime/${anime.slug}`}
        className="inline-flex w-fit items-center gap-1.5 rounded-full text-sm font-semibold text-accent"
      >
        Anime sayfasına git
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>

      <section aria-label="Bölüm yorumları" className="border-t border-line pt-5">
        <CommentsSection animeId={anime.id} episode={episodeNumber} />
      </section>
    </div>
  );
}
