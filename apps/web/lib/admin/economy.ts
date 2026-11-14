import "server-only";

import { db, desc, eq, schema, sql } from "@serialanime/db";
import { MARKET_ITEMS, type MarketItemKind, type MarketRarity } from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";

/**
 * Ekonomi ve market yönetimi için okuma/servis katmanı.
 * Katalog kod içinde tanımlıdır; panel satış, kuşanma ve hediye kayıtlarını görünür kılar.
 */
export interface MarketItemStat {
  id: string;
  title: string;
  kind: MarketItemKind;
  rarity: MarketRarity;
  price: number;
  purchases: number;
  equipped: number;
}

export interface EconomyTotals {
  purchases: number;
  creditsSpent: number;
  uniqueBuyers: number;
  circulatingCredits: number;
  equipped: number;
}

export interface RecentPurchase {
  username: string | null;
  itemId: string;
  price: number;
  createdAt: string;
}

export interface EconomyOverview {
  totals: EconomyTotals | null;
  items: MarketItemStat[];
  recent: RecentPurchase[];
}

async function safe<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

export async function getEconomyOverview(): Promise<EconomyOverview> {
  const [totals, purchaseRows, equippedRows, recent] = await Promise.all([
    safe(async () => {
      const [row] = await db
        .select({
          purchases: sql<number>`count(*)::int`,
          creditsSpent: sql<number>`coalesce(sum(${schema.purchase.pricePaidCredits}), 0)::int`,
          uniqueBuyers: sql<number>`count(distinct ${schema.purchase.userId})::int`,
        })
        .from(schema.purchase);
      const [ledger] = await db
        .select({ total: sql<number>`coalesce(sum(${schema.creditLedgerEntry.amount}), 0)::int` })
        .from(schema.creditLedgerEntry);
      const [equipped] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.equippedItem);
      return {
        purchases: row?.purchases ?? 0,
        creditsSpent: row?.creditsSpent ?? 0,
        uniqueBuyers: row?.uniqueBuyers ?? 0,
        circulatingCredits: ledger?.total ?? 0,
        equipped: equipped?.n ?? 0,
      } satisfies EconomyTotals;
    }, null),

    safe(async () => {
      return db
        .select({ itemId: schema.purchase.itemId, n: sql<number>`count(*)::int` })
        .from(schema.purchase)
        .groupBy(schema.purchase.itemId);
    }, []),

    safe(async () => {
      return db
        .select({ itemId: schema.equippedItem.itemId, n: sql<number>`count(*)::int` })
        .from(schema.equippedItem)
        .groupBy(schema.equippedItem.itemId);
    }, []),

    safe(async () => {
      const rows = await db
        .select({
          username: schema.user.username,
          itemId: schema.purchase.itemId,
          price: schema.purchase.pricePaidCredits,
          createdAt: schema.purchase.createdAt,
        })
        .from(schema.purchase)
        .innerJoin(schema.user, eq(schema.purchase.userId, schema.user.id))
        .orderBy(desc(schema.purchase.createdAt))
        .limit(8);
      return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
    }, []),
  ]);

  const purchaseCounts = new Map(purchaseRows.map((row) => [row.itemId, row.n]));
  const equippedCounts = new Map(equippedRows.map((row) => [row.itemId, row.n]));

  const items: MarketItemStat[] = MARKET_ITEMS.map((item) => ({
    id: item.id,
    title: item.title,
    kind: item.kind,
    rarity: item.rarity,
    price: item.priceCredits,
    purchases: purchaseCounts.get(item.id) ?? 0,
    equipped: equippedCounts.get(item.id) ?? 0,
  })).sort((a, b) => b.purchases - a.purchases || b.price - a.price);

  return { totals, items, recent };
}

export type GrantOutcome = { ok: true } | { ok: false; error: "user_not_found" | "item_not_found" | "already_owned" | "invalid_amount" };

/** Destek/hediye: öğeyi ücretsiz olarak kullanıcının envanterine ekler ve denetim günlüğüne yazar. */
export async function grantMarketItem(params: {
  actorId: string;
  targetUserId: string;
  itemId: string;
}): Promise<GrantOutcome> {
  const item = MARKET_ITEMS.find((entry) => entry.id === params.itemId);
  if (!item) return { ok: false, error: "item_not_found" };

  const inserted = await db
    .insert(schema.purchase)
    .values({ userId: params.targetUserId, itemId: item.id, pricePaidCredits: 0 })
    .onConflictDoNothing()
    .returning({ itemId: schema.purchase.itemId });

  if (inserted.length === 0) return { ok: false, error: "already_owned" };

  await writeAuditLog({
    actorId: params.actorId,
    action: "market.grant",
    targetType: "user",
    targetId: params.targetUserId,
    metadata: { itemId: item.id, title: item.title, rarity: item.rarity },
  });

  return { ok: true };
}

/** Ekonomi ayarı: kullanıcıya Sakura yükler (negatif değer kabul edilmez, üst sınır vardır). */
export async function grantCredits(params: {
  actorId: string;
  targetUserId: string;
  amount: number;
  note?: string | null;
}): Promise<GrantOutcome> {
  if (!Number.isInteger(params.amount) || params.amount < 1 || params.amount > 5000) {
    return { ok: false, error: "invalid_amount" };
  }

  await db.insert(schema.creditLedgerEntry).values({
    userId: params.targetUserId,
    amount: params.amount,
    source: "admin_grant",
    idempotencyKey: `admin-credit:${params.actorId}:${params.targetUserId}:${crypto.randomUUID()}`,
  });

  await writeAuditLog({
    actorId: params.actorId,
    action: "economy.credit_grant",
    targetType: "user",
    targetId: params.targetUserId,
    metadata: { amount: params.amount, note: params.note ?? null },
  });

  return { ok: true };
}
