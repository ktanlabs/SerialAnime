import { NextResponse } from "next/server";
import { and, db, eq, gte, inArray, schema } from "@serialanime/db";
import { authorizeCron, claimCronSlot } from "@/lib/system/cron";
import { shiftStreakDayKey, streakDayKey } from "@/lib/engagement/streak";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Aynı gün ikinci kez çalışmayı engelleyen asgari aralık (20 saat). */
const MIN_INTERVAL_MS = 20 * 60 * 60 * 1000;
/** Hatırlatma tekrarını engelleyen pencere: son 12 saatte streak bildirimi alan atlanır. */
const DUPLICATE_WINDOW_MS = 12 * 60 * 60 * 1000;
const MAX_PER_RUN = 2000;

/**
 * Anime Streak hatırlatması. Gün, seriyle AYNI sabit saat diliminde (Europe/Istanbul) hesaplanır:
 * dün aktif olup bugün henüz izlemeyen kullanıcıya tek bir bildirim düşer.
 *
 * Vercel Cron her gün 17:00 UTC'de (20:00 İstanbul) çağırır — gün bitmeden seriyi korumaya
 * yetecek kadar erken, gece yarısına da uzak.
 */
async function handle(request: Request) {
  const auth = authorizeCron(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  if (auth.mode === "vercel" && !(await claimCronSlot("streak-reminder", MIN_INTERVAL_MS))) {
    return NextResponse.json({ ok: true, skipped: "Bugün zaten çalıştı." });
  }

  const today = streakDayKey();
  const yesterday = shiftStreakDayKey(today, -1);

  const atRisk = await db
    .select({ userId: schema.userStreak.userId, current: schema.userStreak.currentStreak })
    .from(schema.userStreak)
    .where(and(eq(schema.userStreak.lastActiveDay, yesterday), gte(schema.userStreak.currentStreak, 1)))
    .limit(MAX_PER_RUN);

  if (atRisk.length === 0) return NextResponse.json({ ok: true, notified: 0 });

  const alreadyNotified = await db
    .select({ userId: schema.notification.userId })
    .from(schema.notification)
    .where(
      and(
        inArray(
          schema.notification.userId,
          atRisk.map((row) => row.userId),
        ),
        eq(schema.notification.type, "streak"),
        gte(schema.notification.createdAt, new Date(Date.now() - DUPLICATE_WINDOW_MS)),
      ),
    );
  const notifiedIds = new Set(alreadyNotified.map((row) => row.userId));

  const targets = atRisk.filter((row) => !notifiedIds.has(row.userId));
  if (targets.length === 0) return NextResponse.json({ ok: true, notified: 0 });

  await db.insert(schema.notification).values(
    targets.map((row) => ({
      userId: row.userId,
      type: "streak",
      targetType: "streak",
      targetId: today,
    })),
  );

  return NextResponse.json({ ok: true, day: today, notified: targets.length });
}

export const GET = handle;
export const POST = handle;
