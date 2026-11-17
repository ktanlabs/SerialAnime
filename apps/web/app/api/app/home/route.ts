import { NextResponse } from "next/server";
import { currentSeason, SEASON_LABELS } from "@serialanime/shared";
import { appContext, appHeaders } from "@/lib/app/session";
import { listNewest, listSeason, listSpotlight, listTrending } from "@/lib/catalog/catalog";
import { recommendForUser } from "@/lib/catalog/recommend";
import { listContinueWatching } from "@/lib/library/continue-watching";
import { listTimeline } from "@/lib/community/posts";

export const dynamic = "force-dynamic";

/**
 * Ana sayfa: web'in `app/page.tsx` akışının JSON karşılığı. Veri kaynağı aynı fonksiyonlar
 * olduğu için 18+ / Safe Mode filtreleri ve sıralama kuralları web ile birebir aynıdır.
 */
export async function GET(request: Request) {
  const { user, viewer } = await appContext(request);
  const season = currentSeason(new Date());

  const [spotlight, forYou, seasonal, trending, newest, community, continueWatching] = await Promise.all([
    listSpotlight(viewer, 5).catch(() => []),
    recommendForUser(viewer, user?.id ?? null, 14).catch(() => []),
    listSeason(viewer, season, 18).catch(() => []),
    listTrending(viewer, 14).catch(() => []),
    listNewest(viewer, 14).catch(() => []),
    listTimeline({ viewerId: user?.id ?? null, limit: 4 }).catch(() => ({ posts: [], nextCursor: null })),
    user ? listContinueWatching(viewer, user.id, 12).catch(() => []) : Promise.resolve([]),
  ]);

  return NextResponse.json(
    {
      greeting: user?.username ? `Hoş geldin, ${user.username}` : null,
      spotlights: spotlight,
      continueWatching,
      rails: [
        {
          id: "for-you",
          title: "Senin için",
          hint: user ? "İzlediklerine göre seçildi" : "Topluluğun favorileri",
          items: forYou.map((entry) => ({ ...entry.anime, reason: entry.reason })),
        },
        {
          id: "season",
          title: "Bu sezon",
          hint: `${SEASON_LABELS[season.season] ?? ""} ${season.year}`,
          items: seasonal,
        },
        { id: "trending", title: "Trend", hint: "Bu hafta en çok izlenenler", items: trending },
        { id: "newest", title: "Yeni eklenenler", hint: "Katalogdaki son kayıtlar", items: newest },
      ],
      community: community.posts.map((post) => ({
        id: post.id,
        body: post.body,
        createdAt: post.createdAt,
        author: post.author,
        likeCount: post.likeCount,
        replyCount: post.replyCount,
      })),
    },
    { headers: appHeaders() },
  );
}
