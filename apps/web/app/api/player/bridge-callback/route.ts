import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { verifyBridgeSignature } from "@/lib/player/bridge";
import { recordResolveMetric } from "@/lib/player/metrics";
import { db, schema, sql } from "@serialanime/db";
import type { PlayerCachedSource, ProviderEpisodeMatch } from "@serialanime/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_SOURCES = 8;
const MAX_PROVIDER_LENGTH = 40;
const MAX_MATCHES = 6;
/** Sağlayıcı bölüm adresinin ömrü: sayfa adresi aylarca değişmez. */
const PROVIDER_EPISODE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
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

function text(value: unknown, maxLength: number): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim().slice(0, maxLength) : null;
}

/**
 * Çözücünün bildirdiği sağlayıcı sayfa adreslerini (L2) doğrular. Adres yoksa kayıt yine işe yarar:
 * `provider + animeId` ile detay çağrısı yapılır, arama adımı yine atlanır.
 */
function parseMatches(value: unknown): ProviderEpisodeMatch[] {
  if (!Array.isArray(value)) return [];
  const matches: ProviderEpisodeMatch[] = [];
  for (const item of value.slice(0, MAX_MATCHES)) {
    if (typeof item !== "object" || item === null) continue;
    const entry = item as Record<string, unknown>;
    const provider = text(entry.provider, MAX_PROVIDER_LENGTH);
    const animeId = text(entry.animeId, 512);
    if (!provider || !animeId) continue;
    const pageUrl = text(entry.pageUrl, 512);
    matches.push({
      provider,
      animeId,
      episodeId: text(entry.episodeId, 512),
      pageUrl: pageUrl && /^https?:\/\//i.test(pageUrl) ? pageUrl : null,
      title: text(entry.title, 200),
      score: typeof entry.score === "number" && Number.isFinite(entry.score) ? entry.score : undefined,
    });
  }
  return matches;
}

/** Sağlayıcı başına sonuç: devre kesici bu sayılarla çalışır. */
function parseProviderStats(value: unknown): { provider: string; ok: boolean; ms: number }[] {
  if (!Array.isArray(value)) return [];
  const stats: { provider: string; ok: boolean; ms: number }[] = [];
  for (const item of value.slice(0, 20)) {
    if (typeof item !== "object" || item === null) continue;
    const entry = item as Record<string, unknown>;
    const provider = text(entry.provider, MAX_PROVIDER_LENGTH);
    if (!provider) continue;
    stats.push({
      provider,
      ok: entry.ok === true,
      ms: typeof entry.ms === "number" && Number.isFinite(entry.ms) ? Math.round(entry.ms) : 0,
    });
  }
  return stats;
}

/** Aşama süreleri (ms): çözücü `timings` alanında gönderir. */
function parseTimings(value: unknown): Record<string, number> | null {
  if (typeof value !== "object" || value === null) return null;
  const stages: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
      stages[key.slice(0, 24)] = Math.round(raw);
    }
  }
  return Object.keys(stages).length > 0 ? stages : null;
}

/**
 * GitHub Actions (`player-resolve.yml`) çözümleme sonucunu buraya yazar.
 *
 * İstek gövdesi `x-bridge-signature` başlığındaki HMAC-SHA256 değeriyle doğrulanır; anahtar
 * `PLAYER_SECRET`'tır (hem Vercel'de hem depo gizli anahtarlarında aynı olmalı). İmza geçersizse
 * hiçbir şey yazılmaz.
 *
 * İki tabloya yazar:
 *  - `player_stream_cache` — imzalı akış adresleri (L3, saatler yaşar).
 *  - `provider_episodes` — sağlayıcı bölüm sayfasının adresi (L2, 30 gün yaşar).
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

  /*
   * L2: sağlayıcı sayfa adresleri 30 gün saklanır. Yalnızca kaynak bulunduğunda yazılır; "kaynak yok"
   * cevabı eşleşmeyi silmez (adres hâlâ doğru olabilir, hoster geçici olarak susmuş olabilir).
   */
  const matches = parseMatches(record.matches);
  if (!negative && matches.length > 0) {
    const providerExpiry = new Date(Date.now() + PROVIDER_EPISODE_TTL_MS);
    await db
      .insert(schema.providerEpisode)
      .values({ animeId, episodeNumber: episode, matches, expiresAt: providerExpiry })
      .onConflictDoUpdate({
        target: [schema.providerEpisode.animeId, schema.providerEpisode.episodeNumber],
        set: { matches, expiresAt: providerExpiry, resolvedAt: new Date(), updatedAt: new Date() },
      })
      .catch(() => undefined);
  }

  /*
   * L1: anime düzeyinde sağlayıcı eşleşmesi. Bölüm kimliği yoktur (çözücü detay sayfasından bulur).
   * Bir bölüm bulunduğunda anime için de yazılır: dizinin sonraki bölümü arama yapmaz.
   */
  const animeMatches = parseMatches(record.animeMatches);
  if (animeMatches.length > 0) {
    const animeExpiry = new Date(Date.now() + PROVIDER_EPISODE_TTL_MS);
    await db
      .insert(schema.providerMatch)
      .values({ animeId, matches: animeMatches, expiresAt: animeExpiry })
      .onConflictDoUpdate({
        target: schema.providerMatch.animeId,
        set: { matches: animeMatches, expiresAt: animeExpiry, resolvedAt: new Date(), updatedAt: new Date() },
      })
      .catch(() => undefined);
  }

  /*
   * Devre kesici: sağlayıcı başına başarı/başarısızlık. Ardışık 3 düşüşten sonra sağlayıcı 30 dakika
   * atlanır (bkz. lib/player/providers.ts). Başarı sayacı başarısızlığı sıfırlar.
   */
  for (const stat of parseProviderStats(record.providerStats)) {
    const now = new Date();
    await db
      .insert(schema.providerHealth)
      .values({
        name: stat.provider,
        successes: stat.ok ? 1 : 0,
        failures: stat.ok ? 0 : 1,
        lastSuccessAt: stat.ok ? now : null,
        lastFailureAt: stat.ok ? null : now,
        lastDurationMs: stat.ms,
      })
      .onConflictDoUpdate({
        target: schema.providerHealth.name,
        set: {
          successes: stat.ok ? sql`${schema.providerHealth.successes} + 1` : schema.providerHealth.successes,
          failures: stat.ok ? 0 : sql`${schema.providerHealth.failures} + 1`,
          lastSuccessAt: stat.ok ? now : schema.providerHealth.lastSuccessAt,
          lastFailureAt: stat.ok ? schema.providerHealth.lastFailureAt : now,
          lastDurationMs: stat.ms,
          updatedAt: now,
        },
      })
      .catch(() => undefined);
  }

  const stages = parseTimings(record.timings);
  recordResolveMetric({
    animeId,
    episodeNumber: episode,
    source: "worker",
    outcome: negative ? "no_source" : "ready",
    cacheLayer: record.cold === true ? "cold" : "l2",
    durationMs: stages?.totalMs ?? 0,
    stages,
  });

  return jsonOk({ saved: true, animeId, episode, matches: matches.length, expiresAt: expiresAt.toISOString() });
}
