import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { listBookmarkedPosts, listTimeline, listTrends } from "@/lib/community/posts";

export const dynamic = "force-dynamic";

/**
 * Topluluk ekranının tek çağrısı: akış, gündem etiketleri ve (girişliyse) kaydedilenler.
 * Web'in `topluluk` sayfasıyla aynı `lib` fonksiyonlarını kullanır.
 */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  const viewerId = user?.id ?? null;

  const [timeline, trends, bookmarks] = await Promise.all([
    listTimeline({ viewerId, limit: 20 }).catch(() => ({ posts: [], nextCursor: null })),
    listTrends(8).catch(() => []),
    viewerId ? listBookmarkedPosts(viewerId, 40).catch(() => []) : Promise.resolve([]),
  ]);

  return NextResponse.json(
    { ...timeline, trends, bookmarks },
    { headers: appHeaders() },
  );
}
