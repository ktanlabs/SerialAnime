import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { claimStreakWelcome } from "@/lib/engagement/streak";

export const dynamic = "force-dynamic";

/**
 * Günün ilk giriş karşılaması.
 *
 * POST bilinçli: çağrı günü "gösterildi" olarak işaretler, böylece aynı gün ikinci sekme ya da
 * başka cihaz karşılamayı tekrar açmaz. `welcome: null` → bugün zaten gösterildi. Veritabanı
 * hatasında gün işaretlenmez; istemci bir sonraki açılışta yeniden dener.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const welcome = await claimStreakWelcome(user.id).catch(() => undefined);
  if (welcome === undefined) return jsonError("unavailable", 503);

  return jsonOk({ welcome });
}
