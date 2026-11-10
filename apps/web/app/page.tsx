import Link from "next/link";
import { Suspense } from "react";
import { currentSeason, SEASON_LABELS } from "@serialanime/shared";
import type { ContentViewer } from "@serialanime/shared";
import { AiringList } from "@/components/calendar/AiringList";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { CommunityHighlights } from "@/components/community/CommunityHighlights";
import { HomeHero } from "@/components/home/HomeHero";
import { QuickLinks } from "@/components/home/QuickLinks";
import { RailSkeleton, Skeleton } from "@/components/ui/skeleton";
import { listAiringBetween, listSeason, listTrending } from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { listTimeline } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/**
 * Ana Sayfa: vitrin, kaldığın yer, trend, sezon, yaklaşan bölümler ve takip akışı.
 *
 * Her bölüm KENDİ verisini çeker ve `Suspense` sınırı içinde akar: veritabanı yavaş olsa bile
 * sayfa iskeletlerle anında boyanır, bölümler hazır oldukça yerine oturur. Bir bölüm hata
 * verirse yalnızca o bölüm boş durum gösterir; sayfanın geri kalanı etkilenmez.
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const season = currentSeason(new Date());

  return (
    <div className="flex flex-col gap-6 py-4 sm:gap-8 sm:py-6">
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection viewer={viewer} greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null} />
      </Suspense>

      <QuickLinks />

      {sessionUser ? (
        <Suspense fallback={<RailSkeleton />}>
          <ContinueWatchingSection viewer={viewer} userId={sessionUser.id} />
        </Suspense>
      ) : null}

      <Suspense fallback={<RailSkeleton />}>
        <TrendingSection viewer={viewer} />
      </Suspense>

      <Suspense fallback={<RailSkeleton />}>
        <SeasonSection viewer={viewer} season={season} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:gap-8">
        <Suspense fallback={<RailSkeleton count={3} />}>
          <UpcomingSection viewer={viewer} />
        </Suspense>

        <Suspense fallback={<RailSkeleton count={3} />}>
          <CommunitySection viewerId={sessionUser?.id ?? null} />
        </Suspense>
      </div>
    </div>
  );
}

function HeroSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy="true">
      <span className="sr-only">Vitrin yükleniyor…</span>
      <Skeleton className="h-56 w-full rounded-[var(--radius-sheet)] sm:h-72" />
      <div className="flex gap-2">
        <Skeleton className="h-11 w-32 rounded-full" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
    </div>
  );
}

async function HeroSection({ viewer, greeting }: { viewer: ContentViewer | null; greeting: string | null }) {
  const [trending, seasonal] = await Promise.allSettled([listTrending(viewer, 1), listSeason(viewer, currentSeason(new Date()), 1)]);
  const featured =
    (trending.status === "fulfilled" ? trending.value[0] : null) ?? (seasonal.status === "fulfilled" ? seasonal.value[0] : null) ?? null;
  return <HomeHero anime={featured} greeting={greeting} />;
}

async function ContinueWatchingSection({ viewer, userId }: { viewer: ContentViewer | null; userId: string }) {
  const items = await listContinueWatching(viewer, userId, 10).catch(() => []);
  return <ContinueWatchingRail items={items} />;
}

async function TrendingSection({ viewer }: { viewer: ContentViewer | null }) {
  const items = await listTrending(viewer, 14).catch(() => []);
  return (
    <AnimeRail
      eyebrow="Bu hafta"
      title="Trend olanlar"
      items={items}
      emptyText="Katalog hazırlanıyor. Animeler kısa süre içinde burada olacak."
      href="/anime"
      actionLabel="Tüm animeler"
      prioritizeFirst
    />
  );
}

async function SeasonSection({ viewer, season }: { viewer: ContentViewer | null; season: ReturnType<typeof currentSeason> }) {
  const items = await listSeason(viewer, season, 14).catch(() => []);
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

async function UpcomingSection({ viewer }: { viewer: ContentViewer | null }) {
  const now = new Date();
  const entries = await listAiringBetween(viewer, now, new Date(now.getTime() + 24 * 3600 * 1000), 8).catch(() => []);
  return (
    <section aria-label="Yaklaşan bölümler">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Önümüzdeki 24 saat</p>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Yaklaşan bölümler</h2>
        </div>
        <Link href="/takvim" className="shrink-0 text-sm font-semibold text-accent">
          Takvim
        </Link>
      </div>
      <div className="mt-3">
        <AiringList entries={entries} emptyText="Önümüzdeki 24 saatte kayıtlı yayın yok." />
      </div>
    </section>
  );
}

async function CommunitySection({ viewerId }: { viewerId: string | null }) {
  const page = await listTimeline({ viewerId, limit: 3 }).catch(() => ({ posts: [], nextCursor: null }));
  return <CommunityHighlights posts={page.posts} />;
}
