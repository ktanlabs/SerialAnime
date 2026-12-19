import { NextResponse } from "next/server";
import { normalizeSearchQuery } from "@serialanime/shared";
import { searchAnime } from "@/lib/catalog/catalog";
import { searchLists, searchPosts, searchUsers } from "@/lib/search/search";
import { getViewer } from "@/lib/auth/viewer";
import { checkRateLimit } from "@/lib/system/rate-limit";

export const dynamic = "force-dynamic";

const SEARCH_TYPES = ["anime", "users", "posts", "lists", "mixed"] as const;
type SearchType = (typeof SEARCH_TYPES)[number];

function parseType(value: string | null): SearchType {
  return SEARCH_TYPES.includes(value as SearchType) ? (value as SearchType) : "anime";
}

/**
 * Arama. `?type=anime` (varsayılan) | `users` | `posts` | `lists`.
 * Anime sonuçları izleyiciye göre değişir (18+ filtresi) → `private, no-store`.
 * Dakikada istemci başına 60 istek (`lib/system/rate-limit.ts`; Redis varsa paylaşılan, yoksa bellek içi).
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = normalizeSearchQuery(params.get("q") ?? "").slice(0, 100);
  const type = parseType(params.get("type"));
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

  if (query.length < 2) {
    return NextResponse.json({ results: [] }, { headers });
  }

  const limit = await checkRateLimit(request, "search", 120, 60);
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSec) } });
  }

  try {
    if (type === "users") return NextResponse.json({ results: await searchUsers(query) }, { headers });
    if (type === "posts") return NextResponse.json({ results: await searchPosts(query) }, { headers });
    if (type === "lists") return NextResponse.json({ results: await searchLists(query) }, { headers });

    const viewer = await getViewer();

    // Tek istekte üç grup: üst çubuk yazarken her tuş için 3 istek atmaz.
    if (type === "mixed") {
      // Gruplar birbirinden bağımsız: biri hata verirse diğerleri yine döner.
      const [anime, users, lists] = await Promise.all([
        searchAnime(viewer, query, 6).catch(() => []),
        searchUsers(query, 5).catch(() => []),
        searchLists(query, 5).catch(() => []),
      ]);
      return NextResponse.json({ anime, users, lists }, { headers });
    }

    const results = await searchAnime(viewer, query, 20);
    return NextResponse.json({ results }, { headers });
  } catch (error) {
    console.error("[search] istek başarısız", error);
    return NextResponse.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
