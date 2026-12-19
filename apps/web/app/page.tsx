import Link from "next/link";
import { Suspense, cache, type ReactNode } from "react";
import { currentSeason } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ChevronRight } from "lucide-react";

import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { LatestEpisodesRail } from "@/components/anime/LatestEpisodesRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { GenreHubs } from "@/components/home/GenreHubs";
import { HomeHero } from "@/components/home/HomeHero";
import { TopTenRail } from "@/components/home/TopTenRail";
import { buttonVariants } from "@/components/ui/button";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import {
  listMostWatched,
  listRecentEpisodes,
  listSeason,
  listSpotlight,
  listTrending,
} from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { withTimeout } from "@/lib/core/with-timeout";
import { LIST_TIMEOUT_MS, safeList } from "@/lib/core/safe-data";
import { listTimeline } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";

export const dynamic = "force-dynamic";

const HERO_TIMEOUT_MS = 4_000;

const homeSeasonItems = cache((viewer: ContentViewer | null, season: ReturnType<typeof currentSeason>) =>
  listSeason(viewer, season, 14),
);
const homeTrendingItems = cache((viewer: ContentViewer | null) => listTrending(viewer, 14));
const homeSpotlightItems = cache((viewer: ContentViewer | null) => listSpotlight(viewer, 6));
const homeMostWatchedItems = cache((viewer: ContentViewer | null) => listMostWatched(viewer, 10));
const homeRecentEpisodes = cache((viewer: ContentViewer | null) => listRecentEpisodes(viewer, 12));

export default async function HomePage() {
  const [viewer, sessionUser] = await Promise.all([getViewer(), getSessionUser()]);
  const season = currentSeason(new Date());
  const seasonLabel = `${season.year} ${
    season.season === "WINTER"
      ? "Kış"
      : season.season === "SPRING"
        ? "İlkbahar"
        : season.season === "SUMMER"
          ? "Yaz"
          : "Sonbahar"
  }`;

  return (
    <div className="flex min-w-0 flex-col">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} />
      </Suspense>

      <div className="mx-auto flex w-full max-w-[1440px] min-w-0 flex-col gap-10 px-4 pb-10 pt-6 sm:gap-12 sm:px-6 sm:pt-8 lg:px-10">
        {sessionUser ? (
          <Suspense fallback={<RailSkeleton count={2} />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
        ) : null}

        <GenreHubs />

        <Suspense fallback={<RailSkeleton count={5} />}>
          <TopTenSection viewer={viewer} />
        </Suspense>

        <Row title="Şu anda popüler" href="/anime?sirala=trending">
          <Suspense fallback={<RailSkeleton />}>
            <TrendingSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title={`${seasonLabel} sezonu`} href={`/anime?sezon=${season.season}&yil=${season.year}`}>
          <Suspense fallback={<RailSkeleton />}>
            <SeasonSection viewer={viewer} season={season} seasonLabel={seasonLabel} />
          </Suspense>
        </Row>

        <Row title="Son eklenen bölümler" href="/takvim" actionLabel="Takvim">
          <Suspense fallback={<RailSkeleton count={4} />}>
            <RecentEpisodesSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="Topluluktan" href="/topluluk" actionLabel="Akışa git">
          <Suspense fallback={<RailSkeleton count={3} />}>
            <CommunitySection viewerId={sessionUser?.id ?? null} />
          </Suspense>
        </Row>

        {!sessionUser ? <QuietSignUpStrip /> : null}
      </div>
    </div>
  );
}

function Row({
  title,
  href,
  actionLabel = "Tümü",
  children,
}: {
  title: string;
  href?: string;
  actionLabel?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3.5">
      <header className="flex items-end justify-between gap-3">
        <h2 className="text-lg font-bold tracking-[-0.025em] sm:text-xl">{title}</h2>
        {href ? (
          <Link href={href} className="section-link shrink-0">
            {actionLabel}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

function QuietSignUpStrip() {
  return (
    <section
      aria-label="Ücretsiz hesap"
      className="flex flex-col gap-4 border-t border-border/70 pt-8 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h2 className="text-lg font-bold tracking-[-0.025em] sm:text-xl">
          Kaldığın yerden devam et.
        </h2>
        <p className="mt-1 max-w-[52ch] text-sm text-muted-foreground">
          İzleme geçmişin, listelerin ve puanların tüm cihazlarında senkron kalsın.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <Link href="/kayit" className={buttonVariants({ variant: "default", size: "default" })}>
          Ücretsiz katıl
        </Link>
        <Link href="/giris" className={buttonVariants({ variant: "secondary", size: "default" })}>
          Giriş yap
        </Link>
      </div>
    </section>
  );
}

function HeroSkeleton() {
  return (
    <div role="status" aria-busy="true" className="relative">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-[68dvh] min-h-[26rem] max-h-[44rem] w-full rounded-none sm:h-[74dvh] lg:h-[78dvh]" />
    </div>
  );
}

async function HeroSection({ viewer }: { viewer: ContentViewer | null }) {
  const season = currentSeason(new Date());
  const [spotlightItems, seasonalPool, trendingPool] = await Promise.all([
    withTimeout(homeSpotlightItems(viewer), HERO_TIMEOUT_MS),
    withTimeout(homeSeasonItems(viewer, season), HERO_TIMEOUT_MS),
    withTimeout(homeTrendingItems(viewer), HERO_TIMEOUT_MS),
  ]);
  const seasonalItems = seasonalPool?.slice(0, 6) ?? null;
  const fallbackItems = seasonalItems && seasonalItems.length > 0 ? seasonalItems : (trendingPool?.slice(0, 6) ?? []);
  const items =
    spotlightItems && spotlightItems.length > 0
      ? spotlightItems
      : fallbackItems.map((item) => ({
          ...item,
          bannerUrl: null,
          synopsis: null,
          genres: [],
          status: null,
          durationMin: null,
        }));

  return <HomeHero items={items} />;
}

async function ContinueWatchingSection({
  viewer,
  userId,
}: {
  viewer: ContentViewer | null;
  userId: string;
}) {
  const items = await safeList(listContinueWatching(viewer, userId, 10));
  return <ContinueWatchingRail items={items} />;
}

async function TopTenSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(homeMostWatchedItems(viewer));
  return <TopTenRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(homeTrendingItems(viewer));
  return (
    <AnimeRail
      title="Şu anda popüler"
      header={false}
      items={items}
      emptyText="Trend listesi henüz oluşmadı; katalog doldukça burada görünür."
    />
  );
}

async function SeasonSection({
  viewer,
  season,
  seasonLabel,
}: {
  viewer: ContentViewer | null;
  season: ReturnType<typeof currentSeason>;
  seasonLabel: string;
}) {
  const items = await safeList(homeSeasonItems(viewer, season));
  return (
    <AnimeRail
      title={`${seasonLabel} sezonu`}
      header={false}
      items={items}
      emptyText="Bu sezonun animeleri henüz eklenmedi."
    />
  );
}

async function RecentEpisodesSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(homeRecentEpisodes(viewer));
  return <LatestEpisodesRail items={items} />;
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page =
    (await withTimeout(listTimeline({ viewerId, limit: 3 }), LIST_TIMEOUT_MS)) ?? {
      posts: [],
      nextCursor: null,
    };
  return <CommunityHighlights posts={page.posts} header={false} />;
}
