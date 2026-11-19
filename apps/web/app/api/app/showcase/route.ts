import { NextResponse } from "next/server";
import {
  BADGE_DEFINITIONS,
  normalizeShowcaseAnimeIds,
  normalizeShowcaseBadgeIds,
  normalizeSocialLinks,
  storedSocialLinks,
} from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { appContext, appHeaders } from "@/lib/app/session";
import { listEarnedBadgeIds } from "@/lib/engagement/gamification";
import { listLibrary } from "@/lib/library/library";
import { listMyLists } from "@/lib/library/lists";
import {
  getShowcaseSelection,
  setPinnedList,
  setShowcaseAnime,
  setShowcaseBadges,
  setSocialLinks,
} from "@/lib/profile/showcase";

export const dynamic = "force-dynamic";

/**
 * Mobil vitrin düzenleyicisi. Web'in `/ayarlar?bolum=profil` düzenleyicisiyle aynı kuralları
 * kullanır: sabitlenen anime kütüphanede, sabitlenen liste herkese açık, rozetler kazanılmış
 * olmalı. Aday listeleri tek yanıtta döner; düzenleyici ikinci bir istek yapmaz.
 */
export async function GET(request: Request) {
  const { user, viewer } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const [selection, library, lists, earned, linkRows] = await Promise.all([
    getShowcaseSelection(user.id).catch(() => ({ animeIds: [], listId: null, badgeIds: [] })),
    listLibrary(user.id, viewer, "all", 200).catch(() => []),
    listMyLists(user.id).catch(() => []),
    listEarnedBadgeIds(user.id).catch(() => new Set<string>()),
    db
      .select({ socialLinks: schema.user.socialLinks })
      .from(schema.user)
      .where(eq(schema.user.id, user.id))
      .limit(1)
      .catch(() => []),
  ]);

  return NextResponse.json(
    {
      selection,
      links: storedSocialLinks(linkRows[0]?.socialLinks),
      library: library.map((item) => ({ id: item.id, title: item.title, coverUrl: item.coverUrl })),
      lists: lists.map((list) => ({
        id: list.id,
        name: list.name,
        itemCount: list.itemCount,
        visibility: list.visibility,
      })),
      badges: BADGE_DEFINITIONS.filter((badge) => earned.has(badge.id)).map((badge) => ({
        id: badge.id,
        title: badge.title,
        description: badge.description,
        rarity: badge.rarity,
        symbol: badge.symbol,
      })),
    },
    { headers: appHeaders() },
  );
}

/** Vitrinin tamamı tek istekte yazılır; doğrulama sırası web ile aynıdır. */
export async function POST(request: Request) {
  const { user } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: appHeaders() });
  }

  const animeIds = normalizeShowcaseAnimeIds(body.animeIds);
  if (!animeIds) {
    return NextResponse.json({ error: "invalid_anime_ids" }, { status: 400, headers: appHeaders() });
  }

  const badgeIds = normalizeShowcaseBadgeIds(body.badgeIds);
  if (!badgeIds) {
    return NextResponse.json({ error: "invalid_badge_ids" }, { status: 400, headers: appHeaders() });
  }

  if (body.listId !== null && body.listId !== undefined) {
    if (typeof body.listId !== "number" || !Number.isSafeInteger(body.listId)) {
      return NextResponse.json({ error: "invalid_list_id" }, { status: 400, headers: appHeaders() });
    }
  }
  const listId = (body.listId ?? null) as number | null;

  const links = body.links === undefined ? null : normalizeSocialLinks(body.links);
  if (body.links !== undefined && !links) {
    return NextResponse.json({ error: "invalid_links" }, { status: 400, headers: appHeaders() });
  }

  const listResult = await setPinnedList(user.id, listId);
  if (!listResult.ok) {
    const status = listResult.error === "list_not_public" ? 403 : 404;
    return NextResponse.json({ error: listResult.error }, { status, headers: appHeaders() });
  }

  if (!(await setShowcaseAnime(user.id, animeIds))) {
    return NextResponse.json({ error: "not_in_library" }, { status: 403, headers: appHeaders() });
  }

  if (!(await setShowcaseBadges(user.id, badgeIds))) {
    return NextResponse.json({ error: "badge_not_earned" }, { status: 403, headers: appHeaders() });
  }

  if (links) await setSocialLinks(user.id, links);

  return NextResponse.json(
    { animeIds, badgeIds, listId, links: links ?? undefined },
    { headers: appHeaders() },
  );
}
