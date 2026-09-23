import "server-only";

import { headers } from "next/headers";
import { ageBracketFromBirthDate, type ContentViewer } from "@ktanime/shared";
import { auth } from "@/lib/auth";

export interface SessionUser {
  id: string;
  username: string | null;
  /** Yalnızca izleyicinin KENDİ tercihini göstermek içindir (ör. Ayarlar). Oturum çerezi kısa süre
   *  önbelleklenebileceğinden, BAŞKA bir kullanıcının gizlilik durumuna karar vermek için kullanılmaz —
   *  o karar her zaman `lib/social.ts` üzerinden veritabanından taze okunur. */
  isPrivate: boolean;
  viewer: ContentViewer;
}

/**
 * Oturumu (varsa) doğrulanmış kullanıcıya çevirir. İstemcinin söylediği hiçbir şeye güvenilmez:
 * yaş aralığı, doğum tarihinden HER SEFERİNDE yeniden hesaplanır.
 *
 * Kapalı-varsayılan (fail-closed): oturum doğrulanamazsa `null` döner → izleyici anonim sayılır
 * ve 18+ içerik gösterilmez.
 */
export async function sessionUserFromHeaders(requestHeaders: Headers): Promise<SessionUser | null> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: requestHeaders });
  } catch {
    return null;
  }
  if (!session) return null;

  const user = session.user as typeof session.user & {
    username?: string | null;
    birthDate?: string;
    adultContentEnabled?: boolean;
    isPrivate?: boolean;
  };

  return {
    id: user.id,
    username: user.username ?? null,
    isPrivate: Boolean(user.isPrivate),
    viewer: {
      ageBracket: user.birthDate ? ageBracketFromBirthDate(user.birthDate) : "unknown",
      adultContentEnabled: Boolean(user.adultContentEnabled),
    },
  };
}

/** Sunucu bileşenleri için (istek başlıklarını Next'ten alır). */
export async function getSessionUser(): Promise<SessionUser | null> {
  return sessionUserFromHeaders(await headers());
}

/** İçerik politikasının anladığı izleyici (oturum yoksa `null`). */
export async function getViewer() {
  return (await getSessionUser())?.viewer ?? null;
}
