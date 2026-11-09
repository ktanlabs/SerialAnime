import { NextResponse } from "next/server";
import { getActiveAnnouncement } from "@/lib/content/announcements";

export const dynamic = "force-dynamic";

/** Herkese açık: şu an gösterilecek duyuru (yoksa null). Kısa süre önbelleğe alınır; her istemci veritabanına inmez. */
export async function GET() {
  const announcement = await getActiveAnnouncement().catch(() => null);
  return NextResponse.json(
    { announcement },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
