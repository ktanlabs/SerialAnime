import Link from "next/link";
import { currentSeason, SEASON_LABELS } from "@serialanime/shared";
import { AiringList } from "@/components/calendar/AiringList";
import { AnimeRail } from "@/components/anime/AnimeRail";
import { ContinueWatchingRail } from "@/components/anime/ContinueWatchingRail";
import { FollowingHighlights } from "@/components/community/FollowingHighlights";
import { listAiringBetween, listSeason, listTrending } from "@/lib/catalog/catalog";
import { getSessionUser, getViewer } from "@/lib/auth/viewer";
import { listFeed } from "@/lib/community/posts";
import { listContinueWatching } from "@/lib/library/continue-watching";

// İçerik izleyiciye göre değişir (18+ filtresi): sayfa her istekte sunucuda üretilir.
export const dynamic = "force-dynamic";

/**
 * Ana Sayfa (Keşfet yok): trend, sezon ve yaklaşan bölümler burada.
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

  const catalogUnavailable = [trending, seasonal, upcoming].every((result) => result.status === "rejected");

  return (
    <div className="flex flex-col gap-7 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Ana Sayfa</h1>

      {catalogUnavailable ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          İçerikler şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : null}

      <ContinueWatchingRail items={continueWatching.status === "fulfilled" ? continueWatching.value : []} />

      <AnimeRail
        title="Trend"
        items={trending.status === "fulfilled" ? trending.value : []}
        emptyText="Katalog hazırlanıyor. Animeler kısa süre içinde burada olacak."
        action={
          <Link href="/anime" className="text-sm font-semibold text-accent">
            Tüm animeler
          </Link>
        }
        prioritizeFirst
      />

      <AnimeRail
        title={`Bu sezon · ${SEASON_LABELS[season.season] ?? ""} ${season.year}`}
        items={seasonal.status === "fulfilled" ? seasonal.value : []}
        emptyText="Bu sezonun animeleri henüz eklenmedi."
        action={
          <Link href={`/anime?sezon=${season.season}&yil=${season.year}`} className="text-sm font-semibold text-accent">
            Tümünü gör
          </Link>
        }
      />

      <section aria-label="Yaklaşan bölümler">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Yaklaşan bölümler</h2>
          <Link href="/takvim" className="text-sm font-semibold text-accent">
            Takvimi aç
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
  );
}
