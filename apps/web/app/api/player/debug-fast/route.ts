import { NextResponse } from "next/server";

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
    return { url, status: response.status, ms: Date.now() - started, bytes: text.length, head: text.slice(0, 200) };
  } catch (error) {
    return { url, error: String(error), ms: Date.now() - started };
  }
}

export async function GET(request: Request) {
  const titles = (new URL(request.url).searchParams.get("titles") ?? "Frieren: Beyond Journey's End,Sousou no Frieren")
    .split(",")
    .map((title) => title.trim())
    .filter(Boolean);

  const search = await probe(`${BASE}/search?q=${encodeURIComponent(titles[0] ?? "frieren")}`);
  const detail = await probe(`${BASE}/animes/frieren-beyond-journey-s-end`);
  const resolved = await resolveFastEpisode({ titles, episode: 1 }).catch((error: unknown) => ({
    error: String(error),
  }));

  return NextResponse.json({
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    region: process.env.VERCEL_REGION ?? null,
    titles,
    search,
    detail,
    resolved,
  });
}
