import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { and, db, eq, schema } from "@serialanime/db";
import type { PlayerCachedSource } from "@serialanime/db";

/**
 * Sunucusuz akış köprüsü.
 *
 * Sağlayıcı adresleri imzalı ve kısa ömürlü olduğu için sürekli çalışan bir çözücü sunucu
 * gerekiyordu. Bu köprü onun yerine GitHub Actions'ı kullanır:
 *
 *  1. Site önbellekte (player_stream_cache) taze kaynak arar.
 *  2. Yoksa `player-resolve.yml` workflow'unu tetikler ve oynatıcıya "hazırlanıyor" der.
 *  3. Workflow weeb-cli ile çözdüğü adresleri imzalı olarak `/api/player/bridge-callback`'e yazar.
 *  4. Oynatıcı birkaç saniyede bir tekrar sorar; önbellek dolunca oynatma başlar.
 */

const REPO = process.env.PLAYER_GITHUB_REPO?.trim() || "ErenKeten/SerialAnime";
const WORKFLOW = process.env.PLAYER_WORKFLOW_FILE?.trim() || "player-resolve.yml";
const REF = process.env.PLAYER_GITHUB_REF?.trim() || "main";
const TOKEN = process.env.PLAYER_GITHUB_TOKEN?.trim() ?? "";

/** Kaynak, bitmesine bu kadar kaldıysa taze sayılmaz (oynatma sırasında ölmesin). */
const FRESH_MARGIN_MS = 3 * 60_000;
/** Aynı bölüm için saniyeler içinde tekrar workflow tetiklenmesin. */
const DISPATCH_COOLDOWN_MS = 60_000;
const DISPATCH_MEMORY = 500;

const dispatched = new Map<string, number>();

export interface CachedStream {
  provider: string;
  sources: PlayerCachedSource[];
  expiresAt: Date;
}

export function bridgeConfigured(): boolean {
  return TOKEN !== "";
}

export async function readCachedStream(animeId: number, episode: number): Promise<CachedStream | null> {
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

  const row = rows[0];
  if (!row) return null;
  if (row.expiresAt.getTime() < Date.now() + FRESH_MARGIN_MS) return null;
  // Köşe durum: "kaynak yok" işareti (boş `sources`) da taze sayılır; rota 404 döner.
  return row;
}

/** Workflow'u tetikler. Zaten kısa süre önce istendiyse yeniden tetiklemez (true döner). */
export async function requestResolve(input: {
  animeId: number;
  episode: number;
  titles: string[];
}): Promise<boolean> {
  if (!TOKEN) return false;

  const key = `${input.animeId}:${input.episode}`;
  const last = dispatched.get(key) ?? 0;
  if (Date.now() - last < DISPATCH_COOLDOWN_MS) return true;

  if (dispatched.size >= DISPATCH_MEMORY) {
    const now = Date.now();
    for (const [staleKey, at] of dispatched) if (now - at > DISPATCH_COOLDOWN_MS) dispatched.delete(staleKey);
    if (dispatched.size >= DISPATCH_MEMORY) dispatched.clear();
  }
  dispatched.set(key, Date.now());

  const body = JSON.stringify({
    ref: REF,
    inputs: {
      animeId: String(input.animeId),
      episode: String(input.episode),
      titles: JSON.stringify(input.titles.slice(0, 4)),
    },
  });

  // GitHub ara sıra 5xx/bağlantı hatası veriyor; bir kez daha denenir.
  let response: Response | null = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    response = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${TOKEN}`,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "serialanime-player",
        "x-github-api-version": "2022-11-28",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (response?.ok || (response && response.status < 500)) break;
    if (attempt === 1) await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (!response?.ok) {
    // Tetiklenemedi: bir sonraki istekte yeniden denenebilsin.
    const detail = response ? `http ${response.status}` : "ağ hatası";
    const hint = response?.status === 401 || response?.status === 403 ? " (PLAYER_GITHUB_TOKEN geçersiz/süresi dolmuş)" : "";
    console.error(`[player] workflow tetiklenemedi: ${detail}${hint} — ${REPO}/${WORKFLOW}`);
    dispatched.delete(key);
    return false;
  }
  return true;
}

/** Workflow'un gövde imzası: `PLAYER_SECRET` iki tarafta da aynı olmalı. */
export function verifyBridgeSignature(body: string, signature: string): boolean {
  const secret = process.env.PLAYER_SECRET?.trim();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}
