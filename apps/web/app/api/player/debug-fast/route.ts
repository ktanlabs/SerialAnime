import { NextResponse } from "next/server";
import { db, eq, schema } from "@serialanime/db";

import { resolveFastEpisode } from "@/lib/player/fast-source";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BASE = "https://anime-api.ewgsta.workers.dev";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** GEÇİCİ: L1 katmanının sunucudan nerede durduğunu gösterir. Teşhis bitince silinir. */
async function probe(url: string) {
  const started = Date.now();
  try {
    const response = await fetch(url, { headers: { "user-agent": UA }, cache: "no-store" });
    const text = await response.text();
    return { url, status: response.status, ms: Date.now() - started, bytes: text.length, head: text.slice(0, 160) };
  } catch (error) {
    return { url, error: String(error), ms: Date.now() - started };
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const animeId = Number(params.get("animeId") ?? 20314);
  const episode = Number(params.get("episode") ?? 1);

  let titles: string[] = [];
  let cache: unknown = null;
  try {
    const rows = await db
      .select({
        displayTitle: schema.anime.displayTitle,
        titleEnglish: schema.anime.titleEnglish,
        titleRomaji: schema.anime.titleRomaji,
        titleNative: schema.anime.titleNative,
      })
      .from(schema.anime)
      .where(eq(schema.anime.id, animeId))
      .limit(1);
    const anime = rows[0];
    titles = [anime?.displayTitle, anime?.titleEnglish, anime?.titleRomaji, anime?.titleNative].filter(
      (title): title is string => typeof title === "string" && title.trim() !== "",
    );
    cache = await db
      .select({
        provider: schema.playerStreamCache.provider,
        sources: schema.playerStreamCache.sources,
        expiresAt: schema.playerStreamCache.expiresAt,
      })
      .from(schema.playerStreamCache)
      .where(eq(schema.playerStreamCache.animeId, animeId))
      .limit(3);
  } catch (error) {
    cache = String(error);
  }

  const first = titles[0] ?? "frieren";
  const search = await probe(`${BASE}/search?q=${encodeURIComponent(first)}`);
  const resolved = await resolveFastEpisode({ titles, episode }).catch((error: unknown) => ({
    error: String(error),
  }));

  return NextResponse.json({
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    region: process.env.VERCEL_REGION ?? null,
    animeId,
    episode,
    titles,
    search,
    cache,
    resolved,
  });
}
