import { parseBrowseFilters } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { browseAnime, normalizeSearchQuery, searchAnime } from "@/lib/catalog/catalog";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Katalog: süzgeçli liste ya da arama. Sitenin `/anime` sayfasıyla aynı yol:
 * adres parametreleri (`tur`, `sezon`, `yil`, `bicim`, `sirala`, `sayfa`) `parseBrowseFilters` ile
 * doğrulanır, 18+ koşulu izleyiciden gelir. `q` verilirse arama yapılır (site `/api/search`).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const user = await sessionUserFromHeaders(request.headers);
  const viewer = user?.viewer ?? null;

  const query = normalizeSearchQuery(url.searchParams.get("q") ?? "");
  if (query.length >= 2) {
    const results = await searchAnime(viewer, query, 40).catch(() => []);
    return jsonOk({ mode: "search" as const, query, items: results, hasMore: false, page: 1 });
  }

  const raw: Record<string, string> = {};
  for (const [key, value] of url.searchParams) raw[key] = value;
  const filters = parseBrowseFilters(raw, new Date().getFullYear());
  const { items, hasMore } = await browseAnime(viewer, filters);

  return jsonOk({ mode: "browse" as const, filters, items, hasMore, page: filters.page });
}
