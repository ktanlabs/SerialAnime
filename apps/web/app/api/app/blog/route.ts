import { NextResponse } from "next/server";
import { appHeaders } from "@/lib/app/session";
import { listPublishedPosts } from "@/lib/content/blog";

export const dynamic = "force-dynamic";

/**
 * Native blog listesi. Web sayfası yazıları sunucu bileşeninde okur; uygulama bearer taşıdığı
 * için aynı yayınlanmış içerik buradan döner. Gövde listeye konmaz (yalnızca özet), detay ayrı uçta.
 */
export async function GET() {
  const posts = await listPublishedPosts(30).catch(() => null);
  return NextResponse.json(
    { posts, available: posts !== null },
    { headers: appHeaders() },
  );
}
