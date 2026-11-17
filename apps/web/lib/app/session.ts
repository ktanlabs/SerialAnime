import "server-only";

import type { ContentViewer } from "@serialanime/shared";
import { sessionUserFromHeaders, type SessionUser } from "@/lib/auth/viewer";

/**
 * Native istemci (Android / Android TV) için istek bağlamı.
 *
 * Web'de oturum httpOnly çerezden, Safe Mode ise `sa_safe_mode` çerezinden gelir. Native istemcide
 * çerez yoktur: oturum `Authorization: Bearer <token>` başlığıyla (Better Auth `bearer` eklentisi),
 * Safe Mode ise `x-safe-mode: 1` başlığıyla taşınır. 18+ kararı her durumda sunucuda, doğum
 * tarihinden yeniden hesaplanır; istemcinin söylediği yaş bilgisine güvenilmez.
 */
export interface AppContext {
  user: SessionUser | null;
  viewer: ContentViewer;
}

export function safeModeFromRequest(request: Request): boolean {
  return request.headers.get("x-safe-mode") === "1";
}

export async function appContext(request: Request): Promise<AppContext> {
  const safeMode = safeModeFromRequest(request);
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) {
    return { user: null, viewer: { ageBracket: "unknown", adultContentEnabled: false, safeMode } };
  }
  return { user, viewer: { ...user.viewer, safeMode } };
}

/** Native yanıtlar kişiye özeldir: hiçbir ara katman önbelleğine girmemeli. */
export function appHeaders(extra?: Record<string, string>): Record<string, string> {
  return { "Cache-Control": "private, no-store", Vary: "Authorization", ...extra };
}
