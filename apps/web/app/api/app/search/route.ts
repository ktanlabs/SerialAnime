import { NextResponse } from "next/server";
import { normalizeSearchQuery } from "@serialanime/shared";
import { searchAnime } from "@/lib/catalog/catalog";
import { searchLists, searchPosts, searchUsers } from "@/lib/search/search";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const TYPES = ["anime", "users", "posts", "lists"] as const;
type SearchType = (typeof TYPES)[number];

/**
 * Native arama. Web'in `/api/search` ucu izleyiciyi çerezden okur; uygulama bearer taşıdığı için
 * ayrı bir uç gerekir. Sonuçlar izleyiciye göre süzülür (18+ / Safe Mode) ve önbelleğe alınmaz.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = normalizeSearchQuery(params.get("q") ?? "");
  const raw = params.get("type");
  const type: SearchType = TYPES.includes(raw as SearchType) ? (raw as SearchType) : "anime";

  const headers = { "cache-control": "private, no-store" };
  if (query.length < 2) return NextResponse.json({ results: [] }, { headers });

  const user = await sessionUserFromHeaders(request.headers);
  try {
    if (type === "users") return NextResponse.json({ results: await searchUsers(query) }, { headers });
    if (type === "posts") return NextResponse.json({ results: await searchPosts(query) }, { headers });
    if (type === "lists") return NextResponse.json({ results: await searchLists(query) }, { headers });
    const results = await searchAnime(user?.viewer ?? null, query, 24);
    return NextResponse.json({ results }, { headers });
  } catch {
    return NextResponse.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
