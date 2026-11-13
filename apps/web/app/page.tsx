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
import { QuickLinks } from "@/components/home/QuickLinks";
import { TrendingBoard } from "@/components/home/TrendingBoard";
import { UpcomingTimeline } from "@/components/home/UpcomingTimeline";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import { listAiringBetween, listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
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
 * Vitrin → kısayollar → kişisel masa (devam + görev) → 24 saatlik yayın akışı + topluluk →
 * trend panosu → iki sütunlu keşif (sezon / yeni) → türler.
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
    <div className="flex flex-col gap-6 py-4 sm:gap-8 sm:py-5">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null} />
      </Suspense>

      <QuickLinks />

      {sessionUser ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <Suspense fallback={<RailSkeleton />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-36 w-full rounded-[var(--radius-card)]" />}>
            <DailyQuestCard userId={sessionUser.id} />
          </Suspense>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8">
        <Suspense fallback={<RailSkeleton count={4} />}>
          <UpcomingSection viewer={viewer} />
        </Suspense>
        <Suspense fallback={<RailSkeleton count={3} />}>
          <CommunitySection viewerId={sessionUser?.id ?? null} />
        </Suspense>
      </div>

      <Suspense fallback={<RailSkeleton count={6} />}>
        <TrendingSection viewer={viewer} />
      </Suspense>

      <div className="grid gap-6 xl:grid-cols-2 xl:gap-8">
        <Suspense fallback={<RailSkeleton />}>
          <SeasonSection viewer={viewer} season={season} />
        </Suspense>
        <Suspense fallback={<RailSkeleton />}>
          <NewestSection viewer={viewer} />
        </Suspense>
      </div>

      <GenreStrip />
    </div>
  );
}

function HeroSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-[26rem] w-full rounded-[var(--radius-sheet)] sm:h-[29rem] lg:h-[32rem]" />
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

async function UpcomingSection({ viewer }: { viewer: ContentViewer | null }) {
  const now = new Date();
  const entries = await listAiringBetween(viewer, now, new Date(now.getTime() + 24 * 3600 * 1000), 8).catch(() => []);
  return <UpcomingTimeline entries={entries} />;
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
          <p className="eyebrow">Keşif</p>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Türe göre gez</h2>
        </div>
        <Link href="/anime" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-accent">
          Tüm katalog
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="rail -mx-4 mt-3 px-4 pb-1 sm:-mx-5 sm:px-5">
        {FEATURED_GENRES.map((genre) => (
          <li key={genre} className="shrink-0">
            <Link
              href={`/anime?tur=${encodeURIComponent(genre)}`}
              className="flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent"
            >
              {GENRE_LABELS[genre] ?? genre}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
