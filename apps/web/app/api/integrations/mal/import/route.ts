import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { jsonError, jsonOk } from "@/lib/core/http";
import { importMalList } from "@/lib/integrations/mal-import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STATUS = { not_linked: 409, reauth_required: 409, too_soon: 429, mal_unavailable: 502 } as const;

/** Bağlı MyAnimeList hesabındaki listeyi kütüphaneye aktarır (mevcut kayıtlar değişmez). */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  try {
    const result = await importMalList(user.id);
    if (!result.ok) return jsonError(result.error, STATUS[result.error]);
    return jsonOk(result.summary);
  } catch (error) {
    console.error("[mal-import] başarısız:", error instanceof Error ? error.message : error);
    return jsonError("import_failed", 500);
  }
}
