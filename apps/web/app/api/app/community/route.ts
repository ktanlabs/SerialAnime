import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import {
  isTimelineSort,
  listBookmarkedPosts,
  listTimeline,
  listTrends,
} from "@/lib/community/posts";

export const dynamic = "force-dynamic";

/**
 * Topluluk ekranının tek çağrısı: akış, gündem etiketleri ve (girişliyse) kaydedilenler.
 * Web'in `topluluk` sayfasıyla aynı `lib` fonksiyonlarını kullanır.
 *
 * `sort` web'deki sekmelerin karşılığıdır (`for-you` / `latest` / `trending`); bilinmeyen değer
 * kronolojik akışa düşer. Sıralı akışlarda imleç yerine `before` offset olarak okunur.
 */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  const viewerId = user?.id ?? null;
  const params = new URL(request.url).searchParams;
  const rawSort = params.get("sort");
  const sort = isTimelineSort(rawSort) ? rawSort : "latest";
  const parsedOffset = Number.parseInt(params.get("before") ?? "", 10);
  const offset = Number.isSafeInteger(parsedOffset) && parsedOffset > 0 ? parsedOffset : 0;

  const [timeline, trends, bookmarks] = await Promise.all([
    listTimeline({ viewerId, limit: 20, sort, offset }).catch(() => ({ posts: [], nextCursor: null })),
    listTrends(8).catch(() => []),
    viewerId ? listBookmarkedPosts(viewerId, 40).catch(() => []) : Promise.resolve([]),
  ]);

  return NextResponse.json(
    { ...timeline, trends, bookmarks },
    { headers: appHeaders() },
  );
}
