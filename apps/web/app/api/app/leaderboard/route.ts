import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { listLeaderboard, parseLeaderboardPeriod } from "@/lib/engagement/leaderboard";

export const dynamic = "force-dynamic";

/** Mobil liderlik tablosu: `?donem=hafta|all`. Girişsizde de okunur, "sen" işareti düşmez. */
export async function GET(request: Request) {
  const { user } = await appContext(request);
  const period = parseLeaderboardPeriod(new URL(request.url).searchParams.get("donem") ?? undefined);

  const board = await listLeaderboard(period, user?.id ?? null).catch(() => null);
  if (!board) return NextResponse.json({ error: "unavailable" }, { status: 503, headers: appHeaders() });

  return NextResponse.json(board, { headers: appHeaders() });
}
