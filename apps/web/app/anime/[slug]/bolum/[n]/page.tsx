import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { canViewItem, listEpisodeNumbers, parseAnimeSlugId } from "@serialanime/shared";
import { and, db, eq, schema } from "@serialanime/db";
import { AgeRestricted } from "@/components/anime/AgeRestricted";
import { CommentsSection } from "@/components/anime/CommentsSection";
import { VidriftPlayer } from "@/components/player/VidriftPlayer";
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
  const httpsOrNull = (value: string | null | undefined) =>
    value && value.startsWith("https://") ? value : null;
  const siteIconUrl = httpsOrNull(`${SITE_URL}/icons/icon-192.png`);

  return (
    <div className="-mx-4 flex flex-col gap-4">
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

      <div className="px-4">
        <p className="text-sm text-muted">
          <Link href={`/anime/${anime.slug}`} className="font-semibold text-accent">
            {anime.displayTitle}
          </Link>
        </p>
        <div className="mt-1 flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold tracking-tight">{episodeNumber}. Bölüm</h1>
          <div className="flex gap-2">
            <Link
              href={prev ? `/anime/${anime.slug}/bolum/${prev}` : "#"}
              aria-disabled={prev === null}
              className="flex h-10 items-center rounded-full bg-surface-2 px-4 text-sm font-semibold aria-disabled:pointer-events-none aria-disabled:opacity-40"
            >
              Önceki
            </Link>
            <Link
              href={next ? `/anime/${anime.slug}/bolum/${next}` : "#"}
              aria-disabled={next === null}
              className="flex h-10 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-fg aria-disabled:pointer-events-none aria-disabled:opacity-40"
            >
              Sonraki
            </Link>
          </div>
        </div>

        <div className="mt-6">
          <CommentsSection animeId={anime.id} episode={episodeNumber} />
        </div>
      </div>
    </div>
  );
}
