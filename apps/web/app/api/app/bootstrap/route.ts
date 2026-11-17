import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { countUnreadNotifications } from "@/lib/community/notifications";
import { getVersionInfo } from "@/lib/system/releases";
import { getBalance } from "@/lib/engagement/gamification";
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

  const [unread, version, balance, signupsEnabled] = await Promise.all([
    countUnreadNotifications(user.id).catch(() => 0),
    getVersionInfo().catch(() => null),
    getBalance(user.id).catch(() => null),
    isFeatureEnabled("signups_enabled").catch(() => true),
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
      },
      notifications: { unread },
      balance,
      release: version ? { releaseId: version.releaseId, version: version.version, label: version.label } : null,
      signupsEnabled,
    },
    { headers: appHeaders() },
  );
}
