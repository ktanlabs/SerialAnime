import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { claimStreakWelcome } from "@/lib/engagement/streak";

export const dynamic = "force-dynamic";

/**
 * Mobil: günün ilk açılış karşılaması.
 *
 * Web'deki `POST /api/streak/welcome` ile aynı iş kuralını kullanır: çağrı günü "gösterildi"
 * olarak işaretlenir, böylece aynı gün ikinci cihaz/açılış karşılamayı tekrar göstermez.
 * `welcome: null` → bugün zaten gösterildi.
 */
export async function POST(request: Request) {
  const { user } = await appContext(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });
  }

  const welcome = await claimStreakWelcome(user.id).catch(() => undefined);
  if (welcome === undefined) {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: appHeaders() });
  }

  return NextResponse.json({ welcome }, { headers: appHeaders() });
}
