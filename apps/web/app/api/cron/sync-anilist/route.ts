import { NextResponse } from "next/server";
import { runCatalogSync } from "@/lib/catalog/sync/catalog-sync";
import { FALLBACK_MIN_INTERVAL_MS, authorizeCron, claimCronSlot } from "@/lib/system/cron";

export const dynamic = "force-dynamic";
/** Hobby planında izin verilen üst sınır değişebilir; senkron kendi süre bütçesini de uygular. */
export const maxDuration = 60;

/**
 * Katalog senkronu. Vercel Cron GET ile çağırır (zamanlama: `apps/web/vercel.json`);
 * GitHub Actions (`.github/workflows/cron-sync.yml`) ve elle tetikleme de aynı uç noktayı kullanır.
 * Yetkilendirme kuralları için bkz. `lib/system/cron.ts`.
 */
async function handle(request: Request) {
  const auth = authorizeCron(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    if (auth.mode === "vercel" && !(await claimCronSlot("sync-anilist", FALLBACK_MIN_INTERVAL_MS))) {
      return NextResponse.json({ ok: true, skipped: "Son çalışmadan bu yana yeterli süre geçmedi." });
    }

    const stats = await runCatalogSync({ includeAdult: process.env.CATALOG_INCLUDE_ADULT === "true" });
    return NextResponse.json({ mode: auth.mode, ...stats }, { status: stats.ok ? 200 : 502 });
  } catch (error) {
    // Vercel > Logs ve cron çağrı kaydında nedeni görebilmek için JSON olarak döndür.
    const message = error instanceof Error ? error.message : "Bilinmeyen hata";
    console.error("[cron] sync-anilist başarısız:", message);
    return NextResponse.json({ ok: false, error: "sync_failed", message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
