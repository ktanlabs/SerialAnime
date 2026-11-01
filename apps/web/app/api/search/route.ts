import { NextResponse } from "next/server";
import { normalizeSearchQuery, searchAnime } from "@/lib/catalog/catalog";
import { getViewer } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Anime araması. Sonuçlar izleyiciye göre değişir (18+ filtresi) → `private, no-store`.
 * TODO(Faz 1 sonu): Redis oran sınırı.
 */
export async function GET(request: Request) {
  const query = normalizeSearchQuery(new URL(request.url).searchParams.get("q") ?? "");
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

  if (query.length < 2) {
    return NextResponse.json({ results: [] }, { headers });
  }

  try {
    const viewer = await getViewer();
    const results = await searchAnime(viewer, query, 20);
    return NextResponse.json({ results }, { headers });
  } catch {
    return NextResponse.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
