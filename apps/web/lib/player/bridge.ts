import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { and, db, eq, gt, isNull, or, schema } from "@serialanime/db";
import type { PlayerCachedSource, ProviderEpisodeMatch } from "@serialanime/db";

/**
 * Akış önbelleği.
 *
 * `player_stream_cache` tablosunu okur/yazar. Kaynaklar uygulamanın kendisinde çözülür
 * (hızlı API, sonra turkanime.to). GitHub Actions yolu kaldırıldı: oradaki sağlayıcılar boş
 * liste dönüyordu, her istek boşuna dakikalar bekliyordu.
 *
 * `bridge-callback` uç noktası eski kayıtlarla uyumluluk için duruyor; yeni kod oraya yazmaz.
 */

/** "Kaynak yok" işaretinin ömrü; süresi dolunca bir kez daha taranır. */
export const NO_SOURCE_TTL_MS = 10 * 60_000;
/**
 * Kaynak listesinin kalan ömrü bu sürenin altına inince adres bayat sayılır: istemci de aynı
 * payı uygular, kısa ömürlü adresi taze kabul etmez.
 */
export const STREAM_SAFETY_MARGIN_MS = 2 * 60_000;

export interface CachedStream {
  provider: string;
  sources: PlayerCachedSource[];
  expiresAt: Date;
}

export interface CachedProviderEpisode {
  matches: ProviderEpisodeMatch[];
  expiresAt: Date;
}

/**
 * Saklanmış sağlayıcı bölüm adresleri (eski L2 kayıtları).
 *
 * GitHub Actions çözücüsü kaldırıldığı için yeni kayıt yazılmaz; eski satırlar okunabilir kalsın
 * diye fonksiyon duruyor.
 */
export async function readProviderEpisode(
  animeId: number,
  episode: number,
): Promise<CachedProviderEpisode | null> {
  const rows = await db
    .select({ matches: schema.providerEpisode.matches, expiresAt: schema.providerEpisode.expiresAt })
    .from(schema.providerEpisode)
    .where(
      and(
        eq(schema.providerEpisode.animeId, animeId),
        eq(schema.providerEpisode.episodeNumber, episode),
        gt(schema.providerEpisode.expiresAt, new Date()),
      ),
    )
    .limit(1)
    .catch(() => []);

  const row = rows[0];
  if (!row || row.matches.length === 0) return null;
  return { matches: row.matches, expiresAt: row.expiresAt };
}

/** Anime düzeyinde saklanmış sağlayıcı eşleşmesi (eski L1 kayıtları). */
export async function readProviderMatch(animeId: number): Promise<CachedProviderEpisode | null> {
  const rows = await db
    .select({ matches: schema.providerMatch.matches, expiresAt: schema.providerMatch.expiresAt })
    .from(schema.providerMatch)
    .where(and(eq(schema.providerMatch.animeId, animeId), gt(schema.providerMatch.expiresAt, new Date())))
    .limit(1)
    .catch(() => []);

  const row = rows[0];
  if (!row || row.matches.length === 0) return null;
  return { matches: row.matches, expiresAt: row.expiresAt };
}

/**
 * Bölüm engelli mi (hak sahibi talebiyle kaldırıldı)? Anime geneli engel tüm bölümleri kapsar.
 * Engel varsa kaynak çözme hiç denenmez; önbellekteki eski kayıt da servis edilmez.
 */
export async function isStreamBlocked(animeId: number, episode: number): Promise<boolean> {
  const rows = await db
    .select({ id: schema.streamBlock.id })
    .from(schema.streamBlock)
    .where(
      and(
        eq(schema.streamBlock.animeId, animeId),
        or(isNull(schema.streamBlock.episodeNumber), eq(schema.streamBlock.episodeNumber, episode)),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function readCachedStream(
  animeId: number,
  episode: number,
): Promise<CachedStream | null> {
  const rows = await db
    .select({
      provider: schema.playerStreamCache.provider,
      sources: schema.playerStreamCache.sources,
      expiresAt: schema.playerStreamCache.expiresAt,
    })
    .from(schema.playerStreamCache)
    .where(
      and(
        eq(schema.playerStreamCache.animeId, animeId),
        eq(schema.playerStreamCache.episodeNumber, episode),
      ),
    )
    .limit(1)
    .catch(() => []);

  return rows[0] ?? null;
}

/**
 * Çözülmüş kaynak listesini önbelleğe yazar.
 *
 * Adresler imzalı değildir ama hoster'lar onları süreli tutabilir; `ttlMs` çağıran taraftan gelir.
 * Adres bozulursa oynatıcı `/api/player/report` ile düşürür.
 */
export async function writeResolvedStream(input: {
  animeId: number;
  episode: number;
  provider: string;
  sources: PlayerCachedSource[];
  ttlMs: number;
}): Promise<void> {
  const now = new Date();
  const values = {
    provider: input.provider,
    sources: input.sources,
    resolvedAt: now,
    expiresAt: new Date(now.getTime() + input.ttlMs),
    updatedAt: now,
  };
  await db
    .insert(schema.playerStreamCache)
    .values({ animeId: input.animeId, episodeNumber: input.episode, ...values })
    .onConflictDoUpdate({
      target: [schema.playerStreamCache.animeId, schema.playerStreamCache.episodeNumber],
      set: values,
    });
}

/** Eski çözücünün gövde imzası: `PLAYER_SECRET` iki tarafta da aynı olmalı. */
export function verifyBridgeSignature(body: string, signature: string): boolean {
  const secret = process.env.PLAYER_SECRET?.trim();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}
