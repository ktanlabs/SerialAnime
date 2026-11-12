import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { verifyBridgeSignature } from "@/lib/player/bridge";
import { db, schema } from "@serialanime/db";
import type { PlayerCachedSource } from "@serialanime/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_SOURCES = 4;
const MAX_PROVIDER_LENGTH = 40;
/** Ölü kaynak yoklaması: medya proxy'siyle aynı çıkış IP'sinden denenir. */
const PROBE_TIMEOUT_MS = 6_000;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function isAlive(url: string, referer: string | null): Promise<boolean> {
  try {
    const headers: Record<string, string> = { "user-agent": USER_AGENT, accept: "*/*" };
    if (referer) headers.referer = referer;
    const response = await fetch(url, {
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    void response.body?.cancel().catch(() => undefined);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * GitHub Actions (`player-resolve.yml`) çözümleme sonucunu buraya yazar.
 *
 * İstek gövdesi `x-bridge-signature` başlığındaki HMAC-SHA256 değeriyle doğrulanır; anahtar
 * `PLAYER_SECRET`'tır (hem Vercel'de hem depo gizli anahtarlarında aynı olmalı). İmza geçersizse
 * hiçbir şey yazılmaz.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyBridgeSignature(raw, request.headers.get("x-bridge-signature") ?? "")) {
    return jsonError("forbidden", 403);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError("invalid_request", 400);
  }
  if (typeof body !== "object" || body === null) return jsonError("invalid_request", 400);

  const record = body as Record<string, unknown>;
  const animeId = parsePositiveInt(record.animeId);
  const episode = parsePositiveInt(record.episode, 5000);
  const provider = typeof record.provider === "string" ? record.provider.slice(0, MAX_PROVIDER_LENGTH) : null;
  const expiresAtSec = typeof record.expiresAt === "number" ? record.expiresAt : null;

  if (animeId === null || episode === null || !provider) {
    return jsonError("invalid_request", 400);
  }

  const incoming: PlayerCachedSource[] = [];
  if (Array.isArray(record.sources)) {
    for (const item of record.sources.slice(0, MAX_SOURCES)) {
      if (typeof item !== "object" || item === null) continue;
      const source = item as Record<string, unknown>;
      const url = typeof source.url === "string" ? source.url : null;
      if (!url || !/^https:\/\//i.test(url)) continue;
      incoming.push({
        url,
        type: source.type === "hls" ? "hls" : "file",
        server: typeof source.server === "string" ? source.server.slice(0, 80) : null,
        quality: typeof source.quality === "string" ? source.quality.slice(0, 40) : null,
        referer:
          typeof source.referer === "string" && /^https?:\/\//i.test(source.referer)
            ? source.referer.slice(0, 300)
            : null,
      });
    }
  }

  // Ölü kaynaklar (upstream 403/502) önbelleğe yazılmaz: oynatıcı hiçbir kullanıcıya göstermez.
  const checks = await Promise.all(
    incoming.map(async (source) => ({ source, alive: await isAlive(source.url, source.referer ?? null) })),
  );
  const sources: PlayerCachedSource[] = checks.filter((check) => check.alive).map((check) => check.source);
  // Hiç sağlayıcı kaynak veremediyse "kaynak yok" işareti kısa süreliğine saklanır; oynatıcı
  // boşuna beklemez, kullanıcı hemen "kaynak bulunamadı" görür.
  const negative = sources.length === 0;
  // Kaynak varsa ömrü zorunlu; "kaynak yok" işaretinde gerekmez.
  if (!negative && expiresAtSec === null) return jsonError("invalid_request", 400);
  const ttlMs = negative ? 10 * 60_000 : Math.max(60_000, (expiresAtSec ?? 0) * 1000);
  const expiresAt = new Date(Math.max(Date.now() + 60_000, ttlMs));

  await db
    .insert(schema.playerStreamCache)
    .values({ animeId, episodeNumber: episode, provider, sources, expiresAt })
    .onConflictDoUpdate({
      target: [schema.playerStreamCache.animeId, schema.playerStreamCache.episodeNumber],
      set: { provider, sources, expiresAt, resolvedAt: new Date(), updatedAt: new Date() },
    });

  return jsonOk({ saved: true, animeId, episode, expiresAt: expiresAt.toISOString() });
}
