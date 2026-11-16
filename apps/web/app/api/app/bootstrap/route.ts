import { ageBracketFromBirthDate } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { countUnreadNotifications } from "@/lib/community/notifications";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { isFeatureEnabled } from "@/lib/system/flags";

export const dynamic = "force-dynamic";

/**
 * Mobil/TV açılışında tek istek: oturum, okunmamış bildirim sayısı, izinler ve kapalı özellikler.
 * Ağır veri döndürmez; ekranlar kendi uçlarından beslenir.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);

  const [unreadCount, permissions, postsEnabled, signupsEnabled] = await Promise.all([
    user ? countUnreadNotifications(user.id).catch(() => 0) : Promise.resolve(0),
    user ? getPermissionsForUser(user.id).catch(() => new Set<string>()) : Promise.resolve(new Set<string>()),
    isFeatureEnabled("posts_enabled").catch(() => true),
    isFeatureEnabled("signups_enabled").catch(() => true),
  ]);

  return jsonOk({
    user: user
      ? {
          id: user.id,
          username: user.username,
          name: user.name,
          image: user.image,
          isPrivate: user.isPrivate,
          muted: user.muted,
          ageBracket: user.viewer.ageBracket,
          adultContentEnabled: user.viewer.adultContentEnabled,
        }
      : null,
    unreadCount,
    permissions: [...permissions],
    features: { postsEnabled, signupsEnabled },
    serverTime: new Date().toISOString(),
  });
}

/** Yaş aralığı istemcide gösterim için: sunucu kararı `user.viewer` içinde taşınır. */
export type BootstrapAgeBracket = ReturnType<typeof ageBracketFromBirthDate>;
