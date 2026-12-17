import { NextResponse } from "next/server";
import { finalizeDueDeletions } from "@/lib/account/deletion";
import { authorizeCron, claimCronSlot } from "@/lib/system/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Günlük çalışma aralığı: aynı gün ikinci kez taranmasın. */
const MIN_INTERVAL_MS = 20 * 60 * 60 * 1000;

/**
 * Süresi dolan hesap silme taleplerini sonlandırır. Vercel Cron günde bir çağırır; ayrıca
 * girişte durum kontrolü de süresi dolmuş talepleri kendiliğinden sonlandırır.
 */
async function handle(request: Request) {
  const auth = authorizeCron(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    if (auth.mode === "vercel" && !(await claimCronSlot("account-deletions", MIN_INTERVAL_MS))) {
      return NextResponse.json({ ok: true, skipped: "Bugün zaten çalıştı." });
    }
    const finalized = await finalizeDueDeletions();
    return NextResponse.json({ ok: true, finalized });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata";
    console.error("[cron] account-deletions başarısız:", message);
    return NextResponse.json({ ok: false, error: "cleanup_failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
