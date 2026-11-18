import { NextResponse } from "next/server";
import { db, eq, schema } from "@serialanime/db";
import { appContext, appHeaders } from "@/lib/app/session";
import { countUnreadNotifications } from "@/lib/community/notifications";
import { getVersionInfo } from "@/lib/system/releases";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getBalance, getEquippedItems } from "@/lib/engagement/gamification";
import { BANNER_EQUIP_KIND, bannerFromEquipped } from "@/lib/profile/banners";
import { isFeatureEnabled } from "@/lib/system/flags";

export const dynamic = "force-dynamic";

/**
 * Native uygulamanın açılış çağrısı: kimlik, okunmamış bildirim, seviye/puan, yayın bilgisi.
 * Tek istekte döner ki uygulama açılışta üç ayrı tur atmasın.
 */
export async function GET(request: Request) {
  const { user, viewer } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const [unread, version, balance, signupsEnabled, profileRow, equipped, permissions] = await Promise.all([
    countUnreadNotifications(user.id).catch(() => 0),
    getVersionInfo().catch(() => null),
    getBalance(user.id).catch(() => null),
    isFeatureEnabled("signups_enabled").catch(() => true),
    db
      .select({ bio: schema.user.bio, showOnlineStatus: schema.user.showOnlineStatus })
      .from(schema.user)
      .where(eq(schema.user.id, user.id))
      .limit(1)
      .catch(() => []),
    getEquippedItems(user.id).catch(() => ({}) as Record<string, string>),
    // Yönetim girişi uygulamada da görünmeli: izinler açılışta tek istekte gelir.
    getPermissionsForUser(user.id).catch(() => new Set<string>()),
  ]);

  return NextResponse.json(
    {
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        image: user.image,
        isPrivate: user.isPrivate,
        muted: user.muted,
        frozen: user.frozen,
        adultContentEnabled: viewer.adultContentEnabled,
        bio: profileRow[0]?.bio ?? null,
        showOnlineStatus: profileRow[0]?.showOnlineStatus ?? true,
        bannerKey: bannerFromEquipped(equipped[BANNER_EQUIP_KIND]).key,
      },
      notifications: { unread },
      balance,
      release: version ? { releaseId: version.releaseId, version: version.version, label: version.label } : null,
      signupsEnabled,
      permissions: [...permissions],
    },
    { headers: appHeaders() },
  );
}
