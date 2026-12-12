import Link from "next/link";
import { Suspense, cache, type ReactNode } from "react";
import { currentSeason } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { ArrowUpRight } from "lucide-react";

import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { LatestEpisodesRail } from "@/components/anime/LatestEpisodesRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { HomeHero } from "@/components/home/HomeHero";
import { WebOnly } from "@/components/system/WebOnly";
import { TopTenRail } from "@/components/home/TopTenRail";
import { SectionBlock } from "@/components/ui/kit";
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

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/** Vitrin verisini en fazla bu kadar bekleriz; sonrasında ilk ziyaret görünümü açılır. */
const HERO_TIMEOUT_MS = 4_000;

/**
 * Sezon listesi istek başına tekilleştirilir: vitrin ile "Bu sezon" rafı aynı 12 kaydı okur,
 * ikinci sorgu çalışmaz.
 */
const homeSeasonItems = cache((viewer: ContentViewer | null, season: ReturnType<typeof currentSeason>) =>
  listSeason(viewer, season, 12),
);

/** Raflar sayfa kolonunun içinde kalır: kartlar ekran kenarına değmez. */
const RAIL_BLEED = "";

/**
 * Ana Sayfa — akış servisi vitrini.
 *
 * Ritim fotoğraftaki gibidir: tam genişlik afiş → bugünün yayın çizelgesi →
 * haftanın ilk onu → yatay raflar. Yalnızca karar için gerekli bloklar kalır;
 * tekrar eden seçiciler ve süs bölümler kaldırılmıştır.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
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
    <div className="page-frame flex min-w-0 flex-col">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} />
      </Suspense>

      <div className="mt-5 flex min-w-0 flex-col gap-7 sm:mt-8 sm:gap-9">
        {sessionUser ? (
          <Suspense fallback={<RailSkeleton count={2} />}>
            <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
          </Suspense>
        ) : (
          <SignUpBand />
        )}

        <Suspense fallback={<RailSkeleton count={5} />}>
          <TopTenSection viewer={viewer} />
        </Suspense>

        <Row title="Şu anda popüler" href="/anime">
          <Suspense fallback={<RailSkeleton />}>
            <TrendingSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="Bu sezon" href={`/anime?sezon=${season.season}&yil=${season.year}`}>
          <Suspense fallback={<RailSkeleton />}>
            <SeasonSection viewer={viewer} season={season} seasonLabel={seasonLabel} />
          </Suspense>
        </Row>

        <Row title="Son eklenen bölümler" href="/takvim" actionLabel="Takvim">
          <Suspense fallback={<RailSkeleton count={4} />}>
            <RecentEpisodesSection viewer={viewer} />
          </Suspense>
        </Row>

        <Row title="Topluluk" href="/topluluk" actionLabel="Akış">
          <Suspense fallback={<RailSkeleton count={3} />}>
            <CommunitySection viewerId={sessionUser?.id ?? null} />
          </Suspense>
        </Row>

        <WebOnly>
          <AppPromoBand />
        </WebOnly>
      </div>
    </div>
  );
}

/**
 * Raf başlığı — tek kaynak: `SectionBlock`.
 */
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
    <SectionBlock
      title={title}
      action={
        href ? (
          <Link href={href} className="chip">
            {actionLabel}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null
      }
    >
      {children}
    </SectionBlock>
  );
}

/** Ana sayfada native uygulama tanıtım bandı. */
function AppPromoBand() {
  return (
    <section
      aria-label="Uygulama"
      className="rounded-surface border bg-card px-5 py-6 shadow-surface sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-7 sm:py-7"
    >
      <div className="min-w-0">
        <p className="kicker normal-case">Mobil uygulama</p>
        <p className="mt-2.5 font-secondary text-2xl font-bold leading-tight tracking-[-0.035em] sm:text-[1.75rem]">
          SerialAnime cebinde.
        </p>
        <p className="mt-1.5 max-w-[48ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          Android ve iOS için native uygulamayı indir; aynı hesap, aynı listeler.
        </p>
      </div>
      <div className="mt-5 shrink-0 sm:mt-0">
        <Link href="/uygulama-indir" className={buttonVariants({ variant: "default", size: "lg" })}>
          Uygulamayı indir
        </Link>
      </div>
    </section>
  );
}

/** Misafir için akışın başında tek yüzeylik katılım bandı (degrade yok). */
function SignUpBand() {
  return (
    <section
      aria-label="Ücretsiz hesap"
      className="rounded-surface border bg-card px-5 py-6 shadow-surface sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-7 sm:py-7"
    >
      <div className="min-w-0">
        <p className="kicker normal-case">SerialAnime hesabı</p>
        <p className="mt-2.5 font-secondary text-2xl font-bold leading-tight tracking-[-0.035em] sm:text-[1.75rem]">
          Kaldığın yerden devam et.
        </p>
        <p className="mt-1.5 max-w-[48ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          İzleme geçmişin, listelerin ve puanların cihazlar arasında seninle gelir.
        </p>
      </div>
      <div className="mt-5 flex shrink-0 items-center gap-2 sm:mt-0">
        <Link href="/kayit" className={buttonVariants({ variant: "default", size: "lg", className: "flex-1 sm:flex-none" })}>
          Ücretsiz katıl
        </Link>
        <Link href="/giris" className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1 sm:flex-none" })}>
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
      <Skeleton className="h-[22rem] w-full rounded-surface sm:h-[23rem] lg:h-[26rem]" />
    </div>
  );
}

async function HeroSection({ viewer }: { viewer: ContentViewer | null }) {
  const season = currentSeason(new Date());
  // Vitrin askıda kalırsa sonsuz iskelet yerine sezon vitrini gösterilir (4 sn).
  const [spotlightItems, seasonalPool, trendingPool] = await Promise.all([
    withTimeout(listSpotlight(viewer, 5), HERO_TIMEOUT_MS),
    withTimeout(homeSeasonItems(viewer, season), HERO_TIMEOUT_MS),
    withTimeout(listTrending(viewer, 5), HERO_TIMEOUT_MS),
  ]);
  const seasonalItems = seasonalPool?.slice(0, 5) ?? null;
  const fallbackItems = seasonalItems && seasonalItems.length > 0 ? seasonalItems : (trendingPool ?? []);
  const items =
    spotlightItems && spotlightItems.length > 0
      ? spotlightItems
      : fallbackItems.length > 0
        ? fallbackItems.map((item) => ({
            ...item,
            bannerUrl: null,
            synopsis: null,
            genres: [],
            status: null,
            durationMin: null,
          }))
        : [];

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
  const items = await safeList(listMostWatched(viewer, 10));
  return <TopTenRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listTrending(viewer, 14));
  return (
    <AnimeRail
      title="Şu anda popüler"
      header={false}
      items={items}
      emptyText="Trend listesi henüz oluşmadı; katalog doldukça burada görünür."
      railClassName={RAIL_BLEED}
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
      railClassName={RAIL_BLEED}
    />
  );
}

async function RecentEpisodesSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await safeList(listRecentEpisodes(viewer, 12));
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
