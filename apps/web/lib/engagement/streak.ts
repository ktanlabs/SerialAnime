import "server-only";

import { and, db, eq, isNull, ne, or, schema, sql } from "@serialanime/db";
import {
  buildStreakWeek,
  shiftStreakDayKey,
  STREAK_TIME_ZONE,
  streakDayKey,
  streakMilestoneIn,
  streakState,
  type StreakDay,
  type StreakSummary,
  type StreakWelcomePayload,
} from "@serialanime/shared";
import { awardXp } from "./gamification";

/**
 * Anime Streak — gün bazlı seri.
 *
 * Gün hesabı YALNIZCA sunucuda ve sabit bir saat diliminde (`Europe/Istanbul`) yapılır. Böylece
 * istemcinin saatini/saat dilimini değiştirmek seriyi uzatmaz; dünya genelinde herkes için
 * "gün" aynı anda döner. Seri tek satırda tutulur (`user_streaks`), haftalık görünüm ise
 * izleme kayıtlarından (aynı saat diliminde) türetilir.
 *
 * Gün anahtarı yardımcıları `@serialanime/shared` içindedir: web, mobil ve TV aynı hesabı
 * kullanır, gün sınırı hiçbir istemcide farklı yorumlanmaz.
 */
export { shiftStreakDayKey, streakDayKey };
export type { StreakDay, StreakSummary };

/** Her 7 günde bir verilen seri ödülü. */
const XP_PER_WEEK = 25;
const MIN_WATCH_SECONDS = 60;

/** Kullanıcının son 9 gündeki aktif günleri (izleme kayıtlarından, site saat diliminde). */
async function listRecentActiveDays(userId: string): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({
      day: sql<string>`to_char(${schema.watchProgress.updatedAt} at time zone ${STREAK_TIME_ZONE}, 'YYYY-MM-DD')`,
    })
    .from(schema.watchProgress)
    .where(
      and(
        eq(schema.watchProgress.userId, userId),
        sql`${schema.watchProgress.updatedAt} >= now() - interval '9 days'`,
      ),
    );
  return new Set(rows.map((row) => row.day));
}

export async function getStreakSummary(userId: string, now: Date = new Date()): Promise<StreakSummary> {
  const today = streakDayKey(now);
  const yesterday = shiftStreakDayKey(today, -1);

  const [[row], activeDays] = await Promise.all([
    db.select().from(schema.userStreak).where(eq(schema.userStreak.userId, userId)).limit(1),
    listRecentActiveDays(userId).catch(() => new Set<string>()),
  ]);

  const todayActive = activeDays.has(today);
  const last = row?.lastActiveDay ?? null;
  const alive = last === today || last === yesterday;
  const current = alive ? (row?.currentStreak ?? 0) : 0;

  return {
    current,
    longest: Math.max(row?.longestStreak ?? 0, current),
    totalDays: row?.totalDays ?? activeDays.size,
    todayActive,
    atRisk: alive && !todayActive,
    week: buildStreakWeek(today, activeDays),
  };
}

/**
 * Günün ilk giriş karşılaması.
 *
 * `last_welcome_day` koşullu tek güncellemeyle işaretlenir: aynı gün ikinci sekme, ikinci cihaz
 * ya da sayfa yenilemesi karşılamayı tekrar göstermez. Dönüş değeri `null` ise bugünkü
 * karşılama zaten gösterilmiştir.
 */
export async function claimStreakWelcome(
  userId: string,
  now: Date = new Date(),
): Promise<StreakWelcomePayload | null> {
  const today = streakDayKey(now);

  const claimed = await db
    .update(schema.userStreak)
    .set({ lastWelcomeDay: today })
    .where(
      and(
        eq(schema.userStreak.userId, userId),
        or(isNull(schema.userStreak.lastWelcomeDay), ne(schema.userStreak.lastWelcomeDay, today)),
      ),
    )
    .returning({ userId: schema.userStreak.userId });

  if (claimed.length === 0) {
    // Kullanıcının henüz seri satırı yok: oluştur (yarış varsa satır başkası tarafından açılmıştır).
    const inserted = await db
      .insert(schema.userStreak)
      .values({ userId, lastWelcomeDay: today })
      .onConflictDoNothing()
      .returning({ userId: schema.userStreak.userId });
    if (inserted.length === 0) return null;
  }

  const summary = await getStreakSummary(userId, now);
  return {
    day: today,
    summary,
    state: streakState(summary),
    nextMilestoneIn: streakMilestoneIn(summary.current),
  };
}

export interface StreakActivityResult {
  current: number;
  /** Bugün için zaten sayılmışsa true (tekrar istek seriyi büyütmez). */
  alreadyCounted: boolean;
  /** Bu çağrı yeni bir haftalık eşik geçtiyse verilen XP. */
  xpAwarded: number;
}

/**
 * Bir izleme hareketini seriye işler. Gün anahtarı sabit olduğu için aynı gün kaç kez
 * çağrılırsa çağrılsın seri yalnızca BİR kez büyür.
 *
 * Eşzamanlı iki istek yarışırsa `lastActiveDay` koşullu güncellemeyle korunur: ikinci istek
 * 0 satır günceller ve seriyi olduğu gibi döndürür (çift artış olmaz).
 */
export async function recordStreakActivity(
  userId: string,
  positionSec: number,
  now: Date = new Date(),
): Promise<StreakActivityResult> {
  const today = streakDayKey(now);
  const yesterday = shiftStreakDayKey(today, -1);

  const [existing] = await db.select().from(schema.userStreak).where(eq(schema.userStreak.userId, userId)).limit(1);

  if (!existing) {
    const inserted = await db
      .insert(schema.userStreak)
      .values({ userId, currentStreak: 1, longestStreak: 1, totalDays: 1, lastActiveDay: today })
      .onConflictDoNothing()
      .returning({ current: schema.userStreak.currentStreak });
    if (inserted.length === 0) {
      // Başka bir istek aynı anda satırı oluşturdu.
      return { current: 1, alreadyCounted: true, xpAwarded: 0 };
    }
    return { current: 1, alreadyCounted: false, xpAwarded: 0 };
  }

  if (existing.lastActiveDay === today) {
    return { current: existing.currentStreak, alreadyCounted: true, xpAwarded: 0 };
  }

  const next = existing.lastActiveDay === yesterday ? existing.currentStreak + 1 : 1;
  const updated = await db
    .update(schema.userStreak)
    .set({
      currentStreak: next,
      longestStreak: sql`greatest(${schema.userStreak.longestStreak}, ${next})`,
      totalDays: sql`${schema.userStreak.totalDays} + 1`,
      lastActiveDay: today,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(schema.userStreak.userId, userId),
        existing.lastActiveDay === null
          ? sql`${schema.userStreak.lastActiveDay} is null`
          : eq(schema.userStreak.lastActiveDay, existing.lastActiveDay),
      ),
    )
    .returning({ current: schema.userStreak.currentStreak });

  if (updated.length === 0) {
    return { current: existing.currentStreak, alreadyCounted: true, xpAwarded: 0 };
  }

  // Haftalık eşik: her 7. günde bir kez ödül. Anahtar gün içerdiği için tekrar verilemez.
  let xpAwarded = 0;
  if (next % 7 === 0 && positionSec >= MIN_WATCH_SECONDS) {
    const granted = await awardXp(userId, XP_PER_WEEK, "streak_week", `streak_week:${userId}:${today}`).catch(() => false);
    if (granted) xpAwarded = XP_PER_WEEK;
  }

  return { current: next, alreadyCounted: false, xpAwarded };
}
