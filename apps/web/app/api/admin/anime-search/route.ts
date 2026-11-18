import { searchAnimeForAdmin } from "@/lib/admin/anime-search";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonOk } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Kaynak bulucunun arama kutusu: `?q=` ile başlık, kimlik ya da AniList kimliği aranır.
 * Yalnızca katalog düzenleme izni olanlar kullanır.
 */
export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? "";
  const results = await searchAnimeForAdmin(query, 15).catch(() => []);
  return jsonOk({ results });
}
