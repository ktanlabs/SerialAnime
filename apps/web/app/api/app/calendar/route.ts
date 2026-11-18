import { NextResponse } from "next/server";
import { appContext, appHeaders } from "@/lib/app/session";
import { listAiringBetween } from "@/lib/catalog/catalog";

export const dynamic = "force-dynamic";

const HOUR = 3600 * 1000;

/**
 * Mobil: yayın takvimi (web `/takvim` sayfasıyla aynı veri ve 18+ süzgeci).
 * Pencere iki yandan geniş tutulur; istemci saat dilimine göre kendi günlerine böler.
 */
export async function GET(request: Request) {
  const { viewer } = await appContext(request);
  const now = new Date();

  const entries = await listAiringBetween(
    viewer,
    new Date(now.getTime() - 6 * HOUR),
    new Date(now.getTime() + 8 * 24 * HOUR),
  ).catch(() => []);

  return NextResponse.json(
    {
      generatedAt: now.toISOString(),
      entries: entries.map((entry) => ({
        animeId: entry.animeId,
        slug: entry.slug,
        title: entry.title,
        coverUrl: entry.coverUrl,
        episode: entry.episode,
        airingAt: entry.airingAt,
      })),
    },
    { headers: appHeaders() },
  );
}
