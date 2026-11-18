import "server-only";

import { and, db, desc, eq, gte, inArray, schema, sql } from "@serialanime/db";
import { levelFromXp } from "@serialanime/shared";

export type LeaderboardPeriod = "week" | "all";

export const LEADERBOARD_PERIODS: { id: LeaderboardPeriod; label: string; hint: string }[] = [
  { id: "week", label: "Bu hafta", hint: "Son 7 günde kazanılan XP" },
  { id: "all", label: "Tüm zamanlar", hint: "Toplam XP" },
];

const LIMIT = 50;

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string | null;
  displayName: string | null;
  image: string | null;
  /** Seçili dönemde kazanılan XP (sıralamayı belirler). */
  periodXp: number;
  /** Toplam XP'den hesaplanan seviye. */
  level: number;
  isViewer: boolean;
}

export interface LeaderboardView {
  period: LeaderboardPeriod;
  entries: LeaderboardEntry[];
  /** Görüntüleyen ilk 50'de değilse kendi satırı (sıralamasıyla). */
  viewer: LeaderboardEntry | null;
  participants: number;
}

export function parseLeaderboardPeriod(value: string | undefined): LeaderboardPeriod {
  return value === "all" ? "all" : "week";
}

/** Dönem penceresi: haftalık 7 gün, tüm zamanlar için sınır yok. */
function sinceCondition(period: LeaderboardPeriod) {
  return period === "week" ? gte(schema.xpEvent.createdAt, new Date(Date.now() - 7 * 86_400_000)) : undefined;
}

/**
 * Liderlik tablosu. Sıralama yalnızca `xp_events` toplamına dayanır: XP her zaman sunucuda,
 * tek seferlik idempotency anahtarıyla yazıldığı için tablo istemciden manipüle edilemez.
 */
export async function listLeaderboard(period: LeaderboardPeriod, viewerId: string | null): Promise<LeaderboardView> {
  const since = sinceCondition(period);

  // Dönem toplamları (sıralama kaynağı).
  const totals = db
    .select({
      userId: schema.xpEvent.userId,
      xp: sql<number>`sum(${schema.xpEvent.amount})::int`.as("period_xp"),
    })
    .from(schema.xpEvent)
    .where(since)
    .groupBy(schema.xpEvent.userId)
    .as("period_totals");

  const ranked = await db
    .select({
      userId: totals.userId,
      periodXp: totals.xp,
      username: schema.user.username,
      displayName: schema.user.displayUsername,
      image: schema.user.image,
    })
    .from(totals)
    .innerJoin(schema.user, eq(schema.user.id, totals.userId))
    .orderBy(desc(totals.xp))
    .limit(LIMIT);

  const [participantsRow] = await db.select({ n: sql<number>`count(*)::int` }).from(totals);
  const participants = participantsRow?.n ?? 0;

  const userIds = ranked.map((row) => row.userId);
  const allTimeRows =
    userIds.length > 0
      ? await db
          .select({ userId: schema.xpEvent.userId, xp: sql<number>`coalesce(sum(${schema.xpEvent.amount}), 0)::int` })
          .from(schema.xpEvent)
          .where(inArray(schema.xpEvent.userId, userIds))
          .groupBy(schema.xpEvent.userId)
      : [];
  const allTime = new Map(allTimeRows.map((row) => [row.userId, row.xp]));

  const entries: LeaderboardEntry[] = ranked.map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    username: row.username,
    displayName: row.displayName,
    image: row.image,
    periodXp: row.periodXp,
    level: levelFromXp(allTime.get(row.userId) ?? row.periodXp).level,
    isViewer: row.userId === viewerId,
  }));

  let viewer: LeaderboardEntry | null = entries.find((entry) => entry.isViewer) ?? null;
  if (!viewer && viewerId) {
    // İlk 50 dışındaki kullanıcı: kendi XP'si + kendisinden fazla XP'si olan kişi sayısı.
    const [mine] = await db
      .select({ xp: sql<number>`coalesce(sum(${schema.xpEvent.amount}), 0)::int` })
      .from(schema.xpEvent)
      .where(and(eq(schema.xpEvent.userId, viewerId), since));
    const periodXp = mine?.xp ?? 0;

    const [[higher], [lifetime], [profile]] = await Promise.all([
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(totals)
        .where(sql`${totals.xp} > ${periodXp}`),
      db
        .select({ xp: sql<number>`coalesce(sum(${schema.xpEvent.amount}), 0)::int` })
        .from(schema.xpEvent)
        .where(eq(schema.xpEvent.userId, viewerId)),
      db
        .select({ username: schema.user.username, displayName: schema.user.displayUsername, image: schema.user.image })
        .from(schema.user)
        .where(eq(schema.user.id, viewerId))
        .limit(1),
    ]);

    if (periodXp > 0) {
      viewer = {
        rank: (higher?.n ?? 0) + 1,
        userId: viewerId,
        username: profile?.username ?? null,
        displayName: profile?.displayName ?? null,
        image: profile?.image ?? null,
        periodXp,
        level: levelFromXp(lifetime?.xp ?? 0).level,
        isViewer: true,
      };
    }
  }

  return { period, entries, viewer, participants };
}
