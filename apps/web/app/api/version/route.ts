import { NextResponse } from "next/server";
import { getVersionInfo } from "@/lib/system/releases";

// Her istekte taze cevap (CDN'de önbelleklenmez): güncelleme duyurusunun ulaşması buna bağlı.
// Veritabanı yükü `getVersionInfo` içindeki kısa örnek-içi önbellekle korunur.
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getVersionInfo(), {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
