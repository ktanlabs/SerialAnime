import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { db, eq, schema, sql } from "@serialanime/db";

/**
 * Zamanlanmış işlerin ortak kapısı (şimdilik yalnızca katalog senkronu; yeni cron uç noktaları
 * da `authorizeCron` + `claimCronSlot` ikilisini kullanmalı).
 *
 * Yetkilendirme sırası:
 *  1. `CRON_SECRET` tanımlıysa: `Authorization: Bearer <sır>` ZORUNLU (en güvenli yol; Vercel Cron
 *     bu başlığı sır tanımlıyken kendisi ekler, GitHub Actions/Cloudflare Cron elle ekleyebilir).
 *  2. `CRON_SECRET` yoksa ve Vercel üzerinde çalışıyorsak: Vercel Cron'un `vercel-cron/` kullanıcı
 *     aracısı kabul edilir. Bu başlık taklit edilebilir; bu yüzden bu modda iş en fazla
 *     `FALLBACK_MIN_INTERVAL_MS` aralıkla çalışır (bkz. `claimCronSlot`). Böylece kimsenin elle
 *     kurması gereken bir şey kalmaz ama kötüye kullanım da AniList'i yormaz.
 *  3. Yerel geliştirmede (production değilse) sır yoksa çağrı serbesttir.
 */
export const FALLBACK_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type CronAuth =
  | { ok: true; mode: "secret" | "vercel" | "dev" }
  | { ok: false; status: number; error: string };

function safeEqual(a: string, b: string): boolean {
  // Sabit uzunluklu özetler üzerinden zamanlama-güvenli karşılaştırma.
  const da = createHash("sha256").update(a).digest();
  const db2 = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db2);
}

export function authorizeCron(request: Request): CronAuth {
  const secret = process.env.CRON_SECRET ?? process.env.CRON_SHARED_SECRET;

  if (secret) {
    const header = request.headers.get("authorization") ?? "";
    if (header.startsWith("Bearer ") && safeEqual(header.slice("Bearer ".length), secret)) {
      return { ok: true, mode: "secret" };
    }
    return { ok: false, status: 401, error: "unauthorized" };
  }

  const userAgent = request.headers.get("user-agent") ?? "";
  if (process.env.VERCEL === "1" && userAgent.startsWith("vercel-cron/")) {
    return { ok: true, mode: "vercel" };
  }

  if (process.env.NODE_ENV !== "production") {
    return { ok: true, mode: "dev" };
  }

  return { ok: false, status: 401, error: "unauthorized" };
}

/**
 * `name` işi için bir çalışma hakkı alır: son çalışmadan beri `minIntervalMs` geçmediyse `false` döner.
 * Durum `sync_state` tablosunda tutulur (ayrı tablo/migration gerekmez).
 */
export async function claimCronSlot(name: string, minIntervalMs: number): Promise<boolean> {
  const key = `cron_last_run:${name}`;
  const [row] = await db.select().from(schema.syncState).where(eq(schema.syncState.key, key)).limit(1);
  const last = (row?.value as { at?: number } | undefined)?.at ?? 0;
  if (Date.now() - last < minIntervalMs) return false;

  await db
    .insert(schema.syncState)
    .values({ key, value: { at: Date.now() } })
    .onConflictDoUpdate({ target: schema.syncState.key, set: { value: { at: Date.now() }, updatedAt: sql`now()` } });
  return true;
}
