import { eq, schema, sql, db } from "@serialanime/db";
import { BADGE_DEFINITIONS, levelFromXp } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { getBalance, listEarnedBadgeIds, listQuestsForUser } from "@/lib/engagement/gamification";
import { listMyLists } from "@/lib/library/lists";
import { getRoleLabel } from "@/lib/auth/rbac";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Kendi profil özeti. Sitenin `/profil` sayfasındaki kartların verisi:
 * seviye + XP + kredi, kütüphane sayaçları, rozetler, görevler, listeler, rol etiketi.
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [balance, quests, earnedBadgeIds, lists, roleLabel, statsRows] = await Promise.all([
    getBalance(user.id).catch(() => ({ totalXp: 0, credits: 0 })),
    listQuestsForUser(user.id).catch(() => []),
    listEarnedBadgeIds(user.id).catch(() => new Set<string>()),
    listMyLists(user.id).catch(() => []),
    getRoleLabel(user.id).catch(() => null),
    db
      .select({
        titles: sql<number>`count(*)::int`,
        episodes: sql<number>`coalesce(sum(${schema.libraryEntry.episodesWatched}), 0)::int`,
        ratings: sql<number>`count(${schema.libraryEntry.ratingHalfSteps})::int`,
        ratingSum: sql<number>`coalesce(sum(${schema.libraryEntry.ratingHalfSteps}), 0)::int`,
        completed: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'completed')::int`,
        watching: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'watching')::int`,
        planned: sql<number>`count(*) filter (where ${schema.libraryEntry.status} = 'planned')::int`,
        liked: sql<number>`count(*) filter (where ${schema.libraryEntry.liked})::int`,
        saved: sql<number>`count(*) filter (where ${schema.libraryEntry.saved})::int`,
      })
      .from(schema.libraryEntry)
      .where(eq(schema.libraryEntry.userId, user.id))
      .catch(() => []),
  ]);

  const stats = statsRows[0];
  const ratings = stats?.ratings ?? 0;

  return jsonOk({
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      image: user.image,
      isPrivate: user.isPrivate,
      role: roleLabel,
    },
    xp: { ...levelFromXp(balance.totalXp), credits: balance.credits },
    stats: {
      titles: stats?.titles ?? 0,
      episodes: stats?.episodes ?? 0,
      completed: stats?.completed ?? 0,
      watching: stats?.watching ?? 0,
      planned: stats?.planned ?? 0,
      liked: stats?.liked ?? 0,
      saved: stats?.saved ?? 0,
      ratings,
      // Yıldız ortalaması (0,5 adımlı puanların 5 üzerinden karşılığı).
      averageRating: ratings > 0 ? Math.round(((stats?.ratingSum ?? 0) / ratings / 2) * 10) / 10 : null,
    },
    badges: BADGE_DEFINITIONS.map((badge) => ({ ...badge, earned: earnedBadgeIds.has(badge.id) })),
    quests,
    lists,
  });
}
