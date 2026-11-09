import "server-only";

import { createHmac } from "node:crypto";

/**
 * İstek sınırı. `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` tanımlıysa tüm örnekler arasında paylaşılan
 * Redis sayacı (INCR + EXPIRE NX) kullanılır; yoksa ya da Redis erişilemezse bellek içi sayaca düşülür (örnek başına,
 * best-effort). Kimlik: istemci IP'si HMAC ile özetlenir ve yalnızca pencere süresi boyunca (Redis TTL / bellek)
 * tutulur; ham IP hiçbir yere YAZILMAZ.
 */
interface Entry {
  count: number;
  resetAt: number;
}

const memory = new Map<string, Entry>();
const MAX_MEMORY_KEYS = 5000;

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "dev-secret").update(ip).digest("hex").slice(0, 24);
}

function memoryCount(key: string, windowSec: number): { count: number; ttlSec: number } {
  const now = Date.now();
  if (memory.size > MAX_MEMORY_KEYS) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    if (memory.size > MAX_MEMORY_KEYS) memory.clear();
  }
  const existing = memory.get(key);
  if (!existing || existing.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { count: 1, ttlSec: windowSec };
  }
  existing.count += 1;
  return { count: existing.count, ttlSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
}

async function redisCount(key: string, windowSec: number): Promise<{ count: number; ttlSec: number } | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, windowSec, "NX"], ["TTL", key]]),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { result?: number }[];
    const count = data[0]?.result;
    const ttl = data[2]?.result;
    return typeof count === "number" ? { count, ttlSec: typeof ttl === "number" && ttl > 0 ? ttl : windowSec } : null;
  } catch {
    return null;
  }
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

/** `bucket` başına, istemci başına `windowSec` saniyede en fazla `limit` istek. */
export async function checkRateLimit(request: Request, bucket: string, limit: number, windowSec: number): Promise<RateLimitResult> {
  const key = `rl:${bucket}:${clientKey(request)}`;
  const counted = (await redisCount(key, windowSec)) ?? memoryCount(key, windowSec);
  return { ok: counted.count <= limit, retryAfterSec: counted.ttlSec };
}
