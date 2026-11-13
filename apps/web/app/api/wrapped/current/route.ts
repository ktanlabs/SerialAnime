import { wrappedWindow } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { getLiveWrapped } from "@/lib/engagement/wrapped";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Wrapped'ın bu anki durumu: pencere açık mı, ne zaman açılacak ve (açıksa) bu ayın özeti.
 * Pencere bilgisi herkese açıktır (geri sayım için); özet yalnızca oturum sahibine ve
 * yalnızca pencere açıkken hesaplanır.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  const window = wrappedWindow();
  const summary = user && window.isOpen ? await getLiveWrapped(user.id, window.periodKey) : null;

  return jsonOk({
    periodKey: window.periodKey,
    isOpen: window.isOpen,
    opensAt: window.opensAt.toISOString(),
    closesAt: window.closesAt.toISOString(),
    msUntilOpen: window.msUntilOpen,
    msRemaining: window.msRemaining,
    signedIn: Boolean(user),
    summary,
  });
}
