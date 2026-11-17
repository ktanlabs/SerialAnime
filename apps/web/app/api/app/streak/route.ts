import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { getStreakSummary } from "@/lib/engagement/streak";

export const dynamic = "force-dynamic";

/** Mobil: girişli kullanıcının Anime Streak durumu (web kartıyla aynı veri). */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: appHeaders() });

  const summary = await getStreakSummary(user.id).catch(() => null);
  if (!summary) return NextResponse.json({ error: "unavailable" }, { status: 503, headers: appHeaders() });

  return NextResponse.json(summary, { headers: appHeaders() });
}
