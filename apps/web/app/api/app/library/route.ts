import { jsonError, jsonOk } from "@/lib/core/http";
import { isLibraryFilter, listLibrary, type LibraryFilter } from "@/lib/library/library";
import { listContinueWatching } from "@/lib/library/continue-watching";
import { listMyLists } from "@/lib/library/lists";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Kullanıcının kütüphanesi. Sitenin `/listelerim` sayfasıyla aynı kaynak (`listLibrary`):
 * durum süzgeçleri (all/watching/completed/planned/paused/dropped/liked/saved), 18+ filtresi
 * ve "kaldığın yer" rafı. Listeler de aynı çağrıda döner.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const raw = new URL(request.url).searchParams.get("durum");
  const filter: LibraryFilter = isLibraryFilter(raw) ? raw : "all";

  const [items, continueWatching, lists] = await Promise.all([
    listLibrary(user.id, user.viewer, filter),
    listContinueWatching(user.viewer, user.id, 10).catch(() => []),
    listMyLists(user.id).catch(() => []),
  ]);

  return jsonOk({ filter, items, continueWatching, lists });
}
