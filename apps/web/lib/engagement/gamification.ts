import "server-only";

import { and, db, eq, schema, sql } from "@serialanime/db";
import {
  BADGE_DEFINITIONS,
  QUEST_DEFINITIONS,
  QUEST_KINDS,
  advanceQuestProgress,
  getMarketItem,
  levelFromXp,
  periodKeyFor,
  planPurchase,
  questsForEvent,
  type QuestEvent,
  type QuestKind,
  type Result,
} from "@serialanime/shared";

/**
 * XP/Kredi kazandırma. `idempotencyKey` aynı olay için HER ZAMAN aynı olmalı — benzersiz kısıt
 * (`xp_events_idempotency_uq` / `credit_ledger_idempotency_uq`) tekrar denemeleri sessizce yutar.
 * İstemci asla miktar göndermez; miktar her zaman sunucuda, olayın türüne göre sabittir.
 */
export async function awardXp(userId: string, amount: number, source: string, idempotencyKey: string): Promise<boolean> {
  const inserted = await db
    .insert(schema.xpEvent)
    .values({ userId, amount, source, idempotencyKey })
    .onConflictDoNothing()
    .returning({ id: schema.xpEvent.id });
  return inserted.length > 0;
}

export async function awardCredits(userId: string, amount: number, source: string, idempotencyKey: string): Promise<boolean> {
  const inserted = await db
    .insert(schema.creditLedgerEntry)
    .values({ userId, amount, source, idempotencyKey })
    .onConflictDoNothing()
    .returning({ id: schema.creditLedgerEntry.id });
  return inserted.length > 0;
}

/**
 * Günlük SAYIYLA sınırlı XP (ör. "günde en fazla 3 gönderi XP verir"). O güne ait, bu kaynaktan
 * gelen kayıt sayısını okuyup sınırın altındaysa bir sıradaki numarayla ekler. Küçük bir yarış
 * penceresi vardır (iki eşzamanlı istek aynı anda sayabilir); sonucu en kötü ihtimalle sınırı bir
 * kayıt aşar — bir XP olayı için kabul edilebilir, parasal bir işlem değildir.
 */
export async function awardDailyCappedXp(userId: string, source: string, amount: number, dailyCap: number, uniquePart: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const prefix = `${source}:${userId}:${day}:`;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.xpEvent)
    .where(and(eq(schema.xpEvent.userId, userId), sql`${schema.xpEvent.idempotencyKey} like ${prefix + "%"}`));
  if ((row?.n ?? 0) >= dailyCap) return false;
  return awardXp(userId, amount, source, `${prefix}${uniquePart}`);
}

/**
 * "Bu öğe için EN FAZLA BİR KEZ, ömür boyu" + "günde en fazla N farklı öğe" birleşimi
 * (bölüm izleme burada: aynı bölümü tekrar izlemek asla yeniden ödül vermez, ama bir günde
 * ödül alabilecek FARKLI bölüm sayısı sınırlıdır). `awardDailyCappedXp`'ten farkı budur —
 * o, her gün YENİDEN kazanılabilen olaylar (gönderi, yorum) içindir.
 */
export async function awardOncePerItemDailyCapped(
  userId: string,
  source: string,
  amount: number,
  dailyCap: number,
  itemKey: string,
): Promise<boolean> {
  const permanentKey = `${source}:${userId}:item:${itemKey}`;

  const [already] = await db.select({ x: sql`1` }).from(schema.xpEvent).where(eq(schema.xpEvent.idempotencyKey, permanentKey)).limit(1);
  if (already) return false; // Bu tam öğe için daha önce (hangi gün olursa olsun) ödül verilmiş.

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.xpEvent)
    .where(and(eq(schema.xpEvent.userId, userId), eq(schema.xpEvent.source, source), sql`${schema.xpEvent.createdAt} >= ${startOfDay}`));
  if ((row?.n ?? 0) >= dailyCap) return false;

  return awardXp(userId, amount, source, permanentKey);
}

export interface Balance {
  totalXp: number;
  credits: number;
}

export async function getBalance(userId: string): Promise<Balance> {
  const [[xpRow], [creditRow]] = await Promise.all([
    db.select({ total: sql<number>`coalesce(sum(${schema.xpEvent.amount}), 0)::int` }).from(schema.xpEvent).where(eq(schema.xpEvent.userId, userId)),
    db.select({ total: sql<number>`coalesce(sum(${schema.creditLedgerEntry.amount}), 0)::int` }).from(schema.creditLedgerEntry).where(eq(schema.creditLedgerEntry.userId, userId)),
  ]);
  return { totalXp: xpRow?.total ?? 0, credits: creditRow?.total ?? 0 };
}

/**
 * Ham bir görev olayını kaydeder ve eşleşen (aktif dönemdeki) görevlerin ilerlemesini günceller.
 * Tamamlanan görev, ÖDÜLÜ AYNI ÇAĞRIDA otomatik verir (ayrı bir "talep et" adımı yok).
 * `eventIdempotencyKey`: aynı ham olayın iki kez sayılmasını engeller (ör. aynı bölüm tekrar izlenirse).
 */
export async function recordQuestEvent(userId: string, event: QuestEvent, eventIdempotencyKey: string): Promise<void> {
  const logged = await db
    .insert(schema.questEventLog)
    .values({ userId, event, idempotencyKey: eventIdempotencyKey })
    .onConflictDoNothing()
    .returning({ id: schema.questEventLog.id });
  if (logged.length === 0) return; // Bu ham olay zaten sayıldı.

  await evaluateBadgesForEvent(userId, event).catch(() => {
    // Rozet değerlendirmesi başarısız olsa da görev ilerlemesi (aşağıda) yine de işlenir.
  });

  const now = new Date();
  const nowIso = now.toISOString();

  for (const quest of questsForEvent(event)) {
    const periodKey = periodKeyFor(quest.kind, now) ?? "all";

    const [row] = await db
      .select({ progress: schema.userQuest.progress, completedAt: schema.userQuest.completedAt })
      .from(schema.userQuest)
      .where(and(eq(schema.userQuest.userId, userId), eq(schema.userQuest.questId, quest.id), eq(schema.userQuest.periodKey, periodKey)))
      .limit(1);

    const current = { progress: row?.progress ?? 0, completedAt: row?.completedAt?.toISOString() ?? null };
    if (current.completedAt !== null) continue; // Zaten tamamlanmış, bu dönemde tekrar ilerlemez.

    const next = advanceQuestProgress(quest, current, nowIso);

    await db
      .insert(schema.userQuest)
      .values({ userId, questId: quest.id, periodKey, progress: next.progress, completedAt: next.completedAt ? sql`now()` : null })
      .onConflictDoUpdate({
        target: [schema.userQuest.userId, schema.userQuest.questId, schema.userQuest.periodKey],
        set: { progress: next.progress, completedAt: next.completedAt ? sql`now()` : null },
      });

    if (next.completedAt !== null) {
      const rewardKey = `quest:${userId}:${quest.id}:${periodKey}`;
      await Promise.all([
        awardXp(userId, quest.rewardXp, `quest:${quest.id}`, `${rewardKey}:xp`),
        awardCredits(userId, quest.rewardCredits, `quest:${quest.id}`, `${rewardKey}:credits`),
        db.update(schema.userQuest).set({ claimedAt: sql`now()` }).where(and(eq(schema.userQuest.userId, userId), eq(schema.userQuest.questId, quest.id), eq(schema.userQuest.periodKey, periodKey))),
      ]);
    }
  }
}

/**
 * Bir görev olayı geldiğinde eşleşen rozetleri değerlendirir. `BADGE_DEFINITIONS`'ta bu olay
 * türüyle eşleşen tanım yoksa (ör. "rating_given") sessizce hiçbir şey yapmaz — tip güvenliği
 * `badgesForEvent`'in dizi filtresiyle doğal olarak sağlanır, ayrı bir tür daraltmasına gerek yok.
 */
async function evaluateBadgesForEvent(userId: string, event: QuestEvent): Promise<void> {
  const candidates = BADGE_DEFINITIONS.filter((badge) => (badge.event as string) === event);
  if (candidates.length === 0) return;

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.questEventLog)
    .where(and(eq(schema.questEventLog.userId, userId), eq(schema.questEventLog.event, event)));
  const total = row?.n ?? 0;

  for (const badge of candidates) {
    if (total < badge.threshold) continue;
    await awardBadge(userId, badge.id, badge.rewardXp);
  }
}

/** Bir rozeti kazandırır (yalnızca ilk kez; `onConflictDoNothing` çift kazanımı engeller). */
export async function awardBadge(userId: string, badgeId: string, rewardXp: number): Promise<boolean> {
  const inserted = await db
    .insert(schema.userBadge)
    .values({ userId, badgeId })
    .onConflictDoNothing()
    .returning({ badgeId: schema.userBadge.badgeId });
  if (inserted.length === 0) return false;
  if (rewardXp > 0) await awardXp(userId, rewardXp, `badge:${badgeId}`, `badge:${userId}:${badgeId}`);
  return true;
}

export async function listEarnedBadgeIds(userId: string): Promise<Set<string>> {
  const rows = await db.select({ badgeId: schema.userBadge.badgeId }).from(schema.userBadge).where(eq(schema.userBadge.userId, userId));
  return new Set(rows.map((row) => row.badgeId));
}

export interface BadgeBoardEntry {
  id: string;
  title: string;
  description: string;
  rarity: (typeof BADGE_DEFINITIONS)[number]["rarity"];
  symbol: (typeof BADGE_DEFINITIONS)[number]["symbol"];
  threshold: number;
  rewardXp: number;
  earned: boolean;
  /** ISO tarih; kazanılmadıysa null. */
  earnedAt: string | null;
  /** Rozetin koşuluna ait toplam olay sayısı (kazanıldıysa eşiği geçer). */
  progress: number;
}

/**
 * Başarım merkezi: rozet tanımlarını kazanıldı bilgisi ve koşul ilerlemesiyle birleştirir.
 *
 * Ayrı bir rozet sayacı tutulmaz: ilerleme, görev ve rozet değerlendirmesinin zaten yazdığı
 * `quest_event_log` satırlarının olay bazlı sayımıdır. `invite_accepted` gibi doğrudan rozet
 * verilen olaylar bu günlüğe yazılmadığı için ilerlemeleri 0 görünür; kazanıldıysa tarih gelir.
 */
export async function listBadgeBoard(userId: string): Promise<BadgeBoardEntry[]> {
  const [earnedRows, eventRows] = await Promise.all([
    db
      .select({ badgeId: schema.userBadge.badgeId, earnedAt: schema.userBadge.earnedAt })
      .from(schema.userBadge)
      .where(eq(schema.userBadge.userId, userId)),
    db
      .select({ event: schema.questEventLog.event, total: sql<number>`count(*)::int` })
      .from(schema.questEventLog)
      .where(eq(schema.questEventLog.userId, userId))
      .groupBy(schema.questEventLog.event),
  ]);

  const earnedAtById = new Map(earnedRows.map((row) => [row.badgeId, row.earnedAt.toISOString()]));
  const countByEvent = new Map(eventRows.map((row) => [row.event, row.total]));

  return BADGE_DEFINITIONS.map((badge) => ({
    id: badge.id,
    title: badge.title,
    description: badge.description,
    rarity: badge.rarity,
    symbol: badge.symbol,
    threshold: badge.threshold,
    rewardXp: badge.rewardXp,
    earned: earnedAtById.has(badge.id),
    earnedAt: earnedAtById.get(badge.id) ?? null,
    progress: countByEvent.get(badge.event) ?? 0,
  }));
}

export interface QuestView {
  id: string;
  kind: (typeof QUEST_DEFINITIONS)[number]["kind"];
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
}

export async function listQuestsForUser(userId: string, now: Date = new Date()): Promise<QuestView[]> {
  const periodKeys = new Map<QuestKind, string>(QUEST_KINDS.map((kind) => [kind, periodKeyFor(kind, now) ?? "all"]));
  const rows = await db.select().from(schema.userQuest).where(eq(schema.userQuest.userId, userId));
  const progressByKey = new Map(rows.map((row) => [`${row.questId}:${row.periodKey}`, row]));

  return QUEST_DEFINITIONS.map((quest) => {
    const periodKey = periodKeys.get(quest.kind) ?? "all";
    const row = progressByKey.get(`${quest.id}:${periodKey}`);
    return {
      id: quest.id,
      kind: quest.kind,
      title: quest.title,
      description: quest.description,
      target: quest.target,
      progress: row?.progress ?? 0,
      completed: row?.completedAt !== null && row?.completedAt !== undefined,
      rewardXp: quest.rewardXp,
      rewardCredits: quest.rewardCredits,
    };
  });
}

export async function listOwnedItems(userId: string): Promise<Set<string>> {
  const rows = await db.select({ itemId: schema.purchase.itemId }).from(schema.purchase).where(eq(schema.purchase.userId, userId));
  return new Set(rows.map((row) => row.itemId));
}

export type PurchaseOutcome = Result<{ newBalance: number }, "not_found" | "already_owned" | "insufficient_credits">;

/** Satın alma: bakiye kontrolü ve kayıt AYNI transaction'da (yarış koşulunda çifte harcama olmaz). */
export async function purchaseMarketItem(userId: string, itemId: string): Promise<PurchaseOutcome> {
  return db.transaction(async (tx) => {
    const [owned] = await tx.select({ x: sql`1` }).from(schema.purchase).where(and(eq(schema.purchase.userId, userId), eq(schema.purchase.itemId, itemId))).limit(1);
    const [balanceRow] = await tx.select({ total: sql<number>`coalesce(sum(${schema.creditLedgerEntry.amount}), 0)::int` }).from(schema.creditLedgerEntry).where(eq(schema.creditLedgerEntry.userId, userId));

    const plan = planPurchase(itemId, balanceRow?.total ?? 0, Boolean(owned));
    if (!plan.ok) return plan;

    await tx.insert(schema.purchase).values({ userId, itemId, pricePaidCredits: plan.value.priceCredits });
    await tx.insert(schema.creditLedgerEntry).values({
      userId,
      amount: -plan.value.priceCredits,
      source: `purchase:${itemId}`,
      idempotencyKey: `purchase:${userId}:${itemId}`,
    });

    return { ok: true, value: { newBalance: (balanceRow?.total ?? 0) - plan.value.priceCredits } };
  });
}

export async function equipItem(userId: string, kind: string, itemId: string | null): Promise<void> {
  if (itemId === null) {
    await db.delete(schema.equippedItem).where(and(eq(schema.equippedItem.userId, userId), eq(schema.equippedItem.kind, kind)));
    return;
  }
  await db
    .insert(schema.equippedItem)
    .values({ userId, kind, itemId })
    .onConflictDoUpdate({ target: [schema.equippedItem.userId, schema.equippedItem.kind], set: { itemId } });
}

export async function getEquippedItems(userId: string): Promise<Record<string, string>> {
  const rows = await db.select().from(schema.equippedItem).where(eq(schema.equippedItem.userId, userId));
  return Object.fromEntries(rows.map((row) => [row.kind, row.itemId]));
}

export { getMarketItem, levelFromXp };
