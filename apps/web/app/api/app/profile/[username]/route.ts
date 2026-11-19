import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { findProfileByUsername, getViewerRelation } from "@/lib/community/social";
import { listUserPosts } from "@/lib/community/posts";
import { getEquippedItems, listEarnedBadgeIds } from "@/lib/engagement/gamification";
import { BANNER_EQUIP_KIND, bannerFromEquipped } from "@/lib/profile/banners";
import { jsonError } from "@/lib/core/http";
import { EMPTY_SHOWCASE, getProfileShowcase } from "@/lib/profile/showcase";

export const dynamic = "force-dynamic";

/**
 * Genel profil. Gizli hesapta gönderiler yalnızca kendisine ve onaylı takipçilerine döner;
 * karar sunucuda verilir (istemciye bırakılmaz).
 */
export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  const raw = decodeURIComponent((await context.params).username ?? "");
  if (!raw) return jsonError("invalid_username", 400);

  const profile = await findProfileByUsername(raw).catch(() => null);
  if (!profile) return jsonError("not_found", 404);

  const { user, viewer } = await appContext(request);
  const relation = await getViewerRelation(user?.id ?? null, profile.id).catch(() => null);
  const isSelf = user?.id === profile.id;
  const canSeePosts = !profile.isPrivate || isSelf || relation?.edge === "following";

  const [posts, badges, equipped, showcase] = await Promise.all([
    canSeePosts ? listUserPosts(profile.id, user?.id ?? null, 20).catch(() => []) : Promise.resolve([]),
    listEarnedBadgeIds(profile.id).catch(() => new Set<string>()),
    getEquippedItems(profile.id).catch(() => ({}) as Record<string, string>),
    getProfileShowcase(profile.id, viewer).catch(() => EMPTY_SHOWCASE),
  ]);

  return NextResponse.json(
    {
      profile: {
        ...profile,
        createdAt: new Date(profile.createdAt).toISOString(),
        isSelf,
        banned: false,
        bannerKey: bannerFromEquipped(equipped[BANNER_EQUIP_KIND]).key,
      },
      relation,
      canSeePosts,
      posts,
      badges: [...badges],
      showcase,
    },
    { headers: appHeaders() },
  );
}
