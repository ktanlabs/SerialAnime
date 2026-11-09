import { NextResponse } from "next/server";
import { normalizeSearchQuery, searchAnime } from "@/lib/catalog/catalog";
import { getViewer } from "@/lib/auth/viewer";
import { checkRateLimit } from "@/lib/system/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Anime araması. Sonuçlar izleyiciye göre değişir (18+ filtresi) → `private, no-store`.
 * Dakikada istemci başına 60 istek (`lib/system/rate-limit.ts`; Redis varsa paylaşılan, yoksa bellek içi).
 */
export async function GET(request: Request) {
  const query = normalizeSearchQuery(new URL(request.url).searchParams.get("q") ?? "");
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

  if (query.length < 2) {
    return NextResponse.json({ results: [] }, { headers });
  }

  const limit = await checkRateLimit(request, "search", 60, 60);
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSec) } });
  }

  try {
    const viewer = await getViewer();
    const results = await searchAnime(viewer, query, 20);
    return NextResponse.json({ results }, { headers });
  } catch {
    return NextResponse.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
