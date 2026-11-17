import { NextResponse } from "next/server";
import { db, eq, schema } from "@serialanime/db";
import { appContext, appHeaders } from "@/lib/app/session";
import { jsonError } from "@/lib/core/http";
import { getAccountSettings } from "@/lib/core/settings";
import { listPendingFollowRequests } from "@/lib/community/social";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { getMalLink } from "@/lib/integrations/mal-account";
import { AVATAR_OPTIONS } from "@/lib/profile/avatars";
import { BANNER_EQUIP_KIND, PROFILE_BANNERS, bannerFromEquipped } from "@/lib/profile/banners";

export const dynamic = "force-dynamic";

/**
 * Native ayarlar ekranı: web'in `/ayarlar` sayfasının okuduğu her şeyi tek yanıtta toplar.
 * Yazma işlemleri mevcut uç noktalara gider (`/api/profile/*`, `/api/settings/*`,
 * `/api/auth/change-email` …); burada yalnızca okuma vardır.
 */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  if (!user) return jsonError("unauthorized", 401);

  const [row] = await db
    .select({
      email: schema.user.email,
      emailVerified: schema.user.emailVerified,
      bio: schema.user.bio,
      createdAt: schema.user.createdAt,
      showOnlineStatus: schema.user.showOnlineStatus,
      autoSkipIntro: schema.user.autoSkipIntro,
      autoplayNextEpisode: schema.user.autoplayNextEpisode,
    })
    .from(schema.user)
    .where(eq(schema.user.id, user.id))
    .limit(1);

  const [settings, malLink, equipped, pendingRequests] = await Promise.all([
    getAccountSettings(user.id).catch(() => null),
    getMalLink(user.id).catch(() => null),
    getEquippedItems(user.id).catch(() => ({}) as Record<string, string>),
    user.isPrivate ? listPendingFollowRequests(user.id).catch(() => []) : Promise.resolve([]),
  ]);

  return NextResponse.json(
    {
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: row?.email ?? null,
        emailVerified: row?.emailVerified ?? false,
        image: user.image,
        bio: row?.bio ?? null,
        isPrivate: user.isPrivate,
        showOnlineStatus: row?.showOnlineStatus ?? true,
        wrappedPublic: settings?.wrappedPublic ?? false,
        adultContentEnabled: user.viewer?.adultContentEnabled ?? false,
        frozen: user.frozen,
        createdAt: row?.createdAt ? new Date(row.createdAt).toISOString() : null,
      },
      notifications: {
        follows: settings?.follows ?? true,
        likes: settings?.likes ?? true,
        replies: settings?.replies ?? true,
        reposts: settings?.reposts ?? true,
        mentions: settings?.mentions ?? true,
        system: settings?.system ?? true,
      },
      player: {
        autoSkipIntro: row?.autoSkipIntro ?? false,
        autoplayNextEpisode: row?.autoplayNextEpisode ?? true,
      },
      mal: malLink ? { username: malLink.malUsername, connectedAt: malLink.connectedAt } : null,
      bannerKey: bannerFromEquipped(equipped[BANNER_EQUIP_KIND]).key,
      pendingRequests: pendingRequests.map((entry) => ({
        requesterId: entry.requesterId,
        username: entry.username,
        createdAt: entry.createdAt,
      })),
      avatars: AVATAR_OPTIONS.map((option) => ({ key: option.key, name: option.name, src: option.src })),
      banners: PROFILE_BANNERS.map((banner) => ({ key: banner.key, name: banner.name })),
    },
    { headers: appHeaders() },
  );
}
