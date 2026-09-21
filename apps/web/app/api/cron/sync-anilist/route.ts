import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runCatalogSync } from "@/lib/sync/catalog-sync";

export const dynamic = "force-dynamic";
/** Hobby planında izin verilen üst sınır değişebilir; senkron kendi süre bütçesini de uygular. */
export const maxDuration = 60;

function safeEqual(a: string, b: string): boolean {
  // Sabit uzunluklu özetler üzerinden zamanlama-güvenli karşılaştırma.
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db);
}

/**
 * Katalog senkronu. Vercel Cron `Authorization: Bearer $CRON_SECRET` ile GET çağırır;
 * Cloudflare Cron gibi başka tetikleyiciler aynı başlığı gönderebilir.
 * Sır tanımlı değilse uç nokta KAPALIDIR (asla herkese açık çalışmaz).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? process.env.CRON_SHARED_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "cron_not_configured" }, { status: 503 });
  }

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ") || !safeEqual(header.slice("Bearer ".length), secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const stats = await runCatalogSync({ includeAdult: process.env.CATALOG_INCLUDE_ADULT === "true" });
  return NextResponse.json(stats, { status: stats.ok ? 200 : 502 });
}
