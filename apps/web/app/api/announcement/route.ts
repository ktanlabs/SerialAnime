import { NextResponse } from "next/server";
import { getActiveAnnouncement, hasDismissedAnnouncement } from "@/lib/content/announcements";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Herkese açık: şu an gösterilecek duyuru (yoksa null) + oturum açıksa popup'ın bu kullanıcı
 * tarafından kapatılıp kapatılmadığı. Kapatma veritabanında tutulduğu için kalıcıdır.
 * Ziyaretçide yanıt önbelleğe alınır; oturumlu yanıt kişiye özeldir, önbelleğe alınmaz.
 */
export async function GET(request: Request) {
  const [announcement, user] = await Promise.all([
    getActiveAnnouncement().catch(() => null),
    sessionUserFromHeaders(request.headers).catch(() => null),
  ]);

  const dismissed =
    announcement && user ? await hasDismissedAnnouncement(user.id, announcement.id).catch(() => false) : false;

  return NextResponse.json(
    { announcement, dismissed },
    {
      headers: user
        ? { "Cache-Control": "private, no-store" }
        : { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    },
  );
}
