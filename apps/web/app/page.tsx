import Link from "next/link";
import { currentSeason, SEASON_LABELS } from "@serialanime/shared";
import { AiringList } from "@/components/calendar/AiringList";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { FollowingHighlights } from "@/components/community/FollowingHighlights";
import { HomeHero } from "@/components/home/HomeHero";
import { QuickLinks } from "@/components/home/QuickLinks";
import { listAiringBetween, listSeason, listTrending } from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { listFeed } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/**
 * Ana Sayfa: vitrin, kaldığın yer, trend, sezon, yaklaşan bölümler ve takip akışı.
 * Katalog boşsa ya da veritabanına ulaşılamıyorsa sayfa yine açılır (boş durumlar gösterilir).
 */
export default async function HomePage() {
  const viewer = await getViewer();
  const sessionUser = await getSessionUser();
  const now = new Date();
  const season = currentSeason(now);

  const [trending, seasonal, upcoming, continueWatching, followingPosts] = await Promise.allSettled([
    listTrending(viewer, 14),
    listSeason(viewer, season, 14),
    listAiringBetween(viewer, now, new Date(now.getTime() + 24 * 3600 * 1000), 8),
    sessionUser ? listContinueWatching(viewer, sessionUser.id, 10) : Promise.resolve([]),
    sessionUser ? listFeed(sessionUser.id, "following", 3) : Promise.resolve([]),
  ]);

  const catalogUnavailable = [trending, seasonal].every((result) => result.status === "rejected");
  const trendItems = trending.status === "fulfilled" ? trending.value : [];
  const seasonItems = seasonal.status === "fulfilled" ? seasonal.value : [];
  const featured = trendItems[0] ?? seasonItems[0] ?? null;

  return (
    <div className="flex flex-col gap-6 py-4 sm:gap-8 sm:py-6">
      <HomeHero
        anime={featured}
        greeting={sessionUser?.username ? `Hoş geldin, ${sessionUser.username}` : null}
      />

      <QuickLinks />

      {catalogUnavailable ? (
        <p role="status" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
          İçerikler şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : null}

      <ContinueWatchingRail items={continueWatching.status === "fulfilled" ? continueWatching.value : []} />

      <AnimeRail
        eyebrow="Bu hafta"
        title="Trend olanlar"
        items={trendItems}
        emptyText="Katalog hazırlanıyor. Animeler kısa süre içinde burada olacak."
        href="/anime"
        actionLabel="Tüm animeler"
        prioritizeFirst
      />

      <AnimeRail
        eyebrow={`${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
        title="Bu sezon"
        items={seasonItems}
        emptyText="Bu sezonun animeleri henüz eklenmedi."
        href={`/anime?sezon=${season.season}&yil=${season.year}`}
        actionLabel="Tümünü gör"
      />

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:gap-8">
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
            <AiringList
              entries={upcoming.status === "fulfilled" ? upcoming.value : []}
              emptyText="Önümüzdeki 24 saatte kayıtlı yayın yok."
            />
          </div>
        </section>

        <FollowingHighlights posts={followingPosts.status === "fulfilled" ? followingPosts.value : []} />
      </div>
    </div>
  );
}
