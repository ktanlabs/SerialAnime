import Link from "next/link";
import { Suspense } from "react";
import { currentSeason, GENRE_LABELS, SEASON_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowRight } from "lucide-react";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { DailyQuestCard } from "@/components/home/DailyQuestCard";
import { HomeHero } from "@/components/home/HomeHero";
import { TrendingBoard } from "@/components/home/TrendingBoard";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import { listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { listTimeline } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/** Ana sayfada öne çıkan türler (kataloğa hızlı giriş). */
const FEATURED_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Supernatural",
  "Mystery",
  "Sports",
  "Mecha",
] as const;

/**
 * Ana Sayfa — "yayın masası".
 *
 * Vitrin → kısayollar → kişisel masa (devam + görev) → topluluk → trend panosu →
 * iki sütunlu keşif (sezon / yeni) → türler.
 *
 * Her bölüm kendi verisini `Suspense` sınırı içinde çeker: veritabanı yavaşsa sayfa iskeletlerle
 * anında boyanır, bölümler hazır oldukça yerine oturur; bir bölüm hata verirse yalnızca o bölüm
 * boş durum gösterir.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());

  return (
    <div className="flex min-w-0 flex-col gap-8 overflow-x-clip py-4 sm:gap-10 sm:py-6">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null} />
      </Suspense>

      {sessionUser ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
          <Suspense fallback={<RailSkeleton />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-36 w-full rounded-[var(--radius-card)]" />}>
            <DailyQuestCard userId={sessionUser.id} />
          </Suspense>
        </div>
      ) : null}

      <Suspense fallback={<RailSkeleton count={6} />}>
        <TrendingSection viewer={viewer} />
      </Suspense>

      <div className="grid gap-8 xl:grid-cols-2 xl:gap-10">
        <Suspense fallback={<RailSkeleton />}>
          <SeasonSection viewer={viewer} season={season} />
        </Suspense>
        <Suspense fallback={<RailSkeleton />}>
          <NewestSection viewer={viewer} />
        </Suspense>
      </div>

      <Suspense fallback={<RailSkeleton count={3} />}>
        <CommunitySection viewerId={sessionUser?.id ?? null} />
      </Suspense>

      <GenreStrip />
    </div>
  );
}

function HeroSkeleton() {
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]" role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <div className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface">
        <Skeleton className="aspect-[16/9] w-full rounded-none sm:aspect-[2.2/1]" />
        <div className="flex flex-col gap-2 p-4 sm:p-5">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
      <Skeleton className="hidden h-full w-full rounded-[var(--radius-sheet)] lg:block" />
    </div>
  );
}

async function HeroSection({ viewer, greeting }: { viewer: ContentViewer | null; greeting: string | null }) {
  const [spotlight, seasonal] = await Promise.allSettled([
    listSpotlight(viewer, 3),
    listSeason(viewer, currentSeason(new Date()), 3),
  ]);
  const items =
    spotlight.status === "fulfilled" && spotlight.value.length > 0
      ? spotlight.value
      : seasonal.status === "fulfilled"
        ? seasonal.value.map((item) => ({
            ...item,
            bannerUrl: null,
            synopsis: null,
            genres: [],
            status: null,
            durationMin: null,
          }))
        : [];
  return <HomeHero items={items} greeting={greeting} />;
}

async function ContinueWatchingSection({ viewer, userId }: { viewer: ContentViewer | null; userId: string }) {
  const items = await listContinueWatching(viewer, userId, 10).catch(() => []);
  return <ContinueWatchingRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await listTrending(viewer, 14).catch(() => []);
  return <TrendingBoard items={items} />;
}

async function SeasonSection({ viewer, season }: { viewer: ContentViewer | null; season: ReturnType<typeof currentSeason> }) {
  const items = await listSeason(viewer, season, 10).catch(() => []);
  return (
    <AnimeRail
      eyebrow={`${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
      title="Bu sezon"
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
      href={`/anime?sezon=${season.season}&yil=${season.year}`}
      actionLabel="Tümünü gör"
    />
  );
}

async function NewestSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await listNewest(viewer, 10).catch(() => []);
  return (
    <AnimeRail
      eyebrow="Taze"
      title="Yeni eklenenler"
      items={items}
      emptyText="Kataloğa henüz yeni kayıt eklenmedi."
      href="/anime?sirala=yeni"
      actionLabel="Tümü"
    />
  );
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page = await listTimeline({ viewerId, limit: 3 }).catch(() => ({ posts: [], nextCursor: null }));
  return <CommunityHighlights posts={page.posts} />;
}

/** Tür kısayolları: tek dokunuşla süzgeçli kataloğa gider. */
function GenreStrip() {
  return (
    <section aria-label="Türler">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Keşif</p>
          <h2 className="text-xl font-semibold sm:text-[1.35rem]">Türe göre gez</h2>
        </div>
        <Link
          href="/anime"
          className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-field)] px-1 py-1 text-sm font-medium text-muted transition-colors hover:text-fg"
        >
          Tüm katalog
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-3 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {FEATURED_GENRES.map((genre) => (
          <li key={genre}>
            <Link
              href={`/anime?tur=${encodeURIComponent(genre)}`}
              className="flex h-11 items-center justify-between gap-2 bg-surface px-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
            >
              {GENRE_LABELS[genre] ?? genre}
              <ArrowRight className="size-3.5 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
