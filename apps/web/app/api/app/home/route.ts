import { currentSeason } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
import { listContinueWatching } from "@/lib/library/continue-watching";
import { listTimeline } from "@/lib/community/posts";
import { getActiveAnnouncement } from "@/lib/content/announcements";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Ana sayfa beslemesi — sitenin `app/page.tsx` bileşenleriyle AYNI fonksiyonları çağırır:
 * vitrin, sezon, trend, yeni eklenenler, kaldığın yer, topluluk akışı, duyuru.
 * 18+ filtresi izleyiciye göre sunucuda uygulanır (istemciye karar bırakılmaz).
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  const viewer = user?.viewer ?? null;
  const season = currentSeason(new Date());

  const [spotlight, trending, newest, seasonItems, continueWatching, timeline, announcement] = await Promise.all([
    listSpotlight(viewer, 5).catch(() => []),
    listTrending(viewer, 12).catch(() => []),
    listNewest(viewer, 12).catch(() => []),
    listSeason(viewer, season, 12).catch(() => []),
    user ? listContinueWatching(viewer, user.id, 10).catch(() => []) : Promise.resolve([]),
    listTimeline({ viewerId: user?.id ?? null, limit: 6 }).catch(() => ({ posts: [], nextCursor: null })),
    getActiveAnnouncement().catch(() => null),
  ]);

  return jsonOk({
    greeting: user?.username ? `Hoş geldin, ${user.username}` : null,
    season: { season: season.season, year: season.year },
    spotlight,
    trending,
    newest,
    seasonItems,
    continueWatching,
    posts: timeline.posts,
    announcement,
  });
}
