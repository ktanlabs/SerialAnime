import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { and, db, eq, gt, isNull, lt, ne, or, schema } from "@serialanime/db";
import type { PlayerCachedSource, ProviderEpisodeMatch } from "@serialanime/db";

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

/** "Kaynak yok" işaretinin ömrü; süresi dolunca bir kez daha taranır. */
export const NO_SOURCE_TTL_MS = 10 * 60_000;
/**
 * İmzalı akış adresinin kalan ömrü bu sürenin altına inince adres bayat sayılır: istemci de aynı
 * payı uygular, kısa ömürlü adresi taze kabul etmez. Kilit eşiği de bu değerdir; aksi hâlde rota
 * bayat kaydı kilitleyemez, workflow hiç tetiklenmez ve oynatıcı boşuna bekler.
 */
export const STREAM_SAFETY_MARGIN_MS = 2 * 60_000;
/**
 * Aynı bölüm için eş zamanlı onlarca workflow tetiklenmesini önleyen kilit. Kilit önbellek
 * tablosunda `provider` alanıyla tutulur; sunucusuz örnekler arasında paylaşılır ve süresi
 * kendiliğinden dolar.
 */
const RESOLVE_LOCK = "__resolving__";
const RESOLVE_LOCK_MS = 120_000;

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
 * Saklanmış sağlayıcı bölüm adresleri (L2).
 *
 * `player_stream_cache` yalnızca imzalı akış adresini tutar ve saatler içinde ölür; bu tablo sağlayıcı
 * sayfasının adresini 30 gün tutar. Kayıt taze ise çözümleme arama adımını atlar.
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

/**
 * Anime düzeyinde saklanmış sağlayıcı eşleşmesi (L1).
 *
 * Bölüm hiç görülmemişse (yeni bölüm, ilk bölüm) arama adımı yine de atlanır: çözücü sağlayıcının
 * detay sayfasından bölümü kendi bulur. 30 gün yaşar.
 */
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

export function bridgeConfigured(): boolean {
  return TOKEN !== "";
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

  const row = rows[0];
  if (!row) return null;
  // "Çözülüyor" kilidi kaynak değildir: rota yeniden tetikleme yoluna düşer.
  if (row.provider === RESOLVE_LOCK) return null;
  /*
   * TARAMA TEKRARI YOK: Bir bölüm bir kez tarandıysa kaynak listesi süresi dolsa bile döndürülür.
   * İmzalı adresler eskiyebilir; oynatıcı açamadığı kaynağı `/api/player/report` ile bildirir ve
   * listeden düşürür. Liste tümüyle boşalırsa satır silinir → bir sonraki açılışta YENİDEN taranır.
   * Böylece her ziyarette aynı bölüm için yeniden tarama (ve dakikalarca bekleme) olmaz.
   */
  return row;
}

/**
 * Kalıcı olmayan ama uzun ömürlü kaynak listesini önbelleğe yazar (L1 katmanı).
 *
 * Hızlı API'nin verdiği MP4 adreslerinin imzası yoktur; bu yüzden `ttlMs` aylarla ölçülür ve
 * kullanıcı bir daha kaynak beklemez. Adres bozulursa oynatıcı `/api/player/report` ile düşürür.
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

/** Workflow'u tetikler. Zaten kısa süre önce istendiyse yeniden tetiklemez (true döner). */
export async function requestResolve(input: {
  animeId: number;
  episode: number;
  titles: string[];
  /** L2/L1 kaydı: saklanmış sağlayıcı sayfa adresleri. Doluysa çözücü arama adımını atlar. */
  matches?: ProviderEpisodeMatch[];
  /** Denenecek sağlayıcılar (öncelik sırası). Boşsa çözücünün varsayılanı. */
  priority?: string[];
  /** Atanacak sağlayıcılar: yönetici kapattı ya da devre kesici açık. */
  skip?: string[];
}): Promise<boolean> {
  if (!TOKEN) return false;

  // Başka bir istek (başka bir sunucusuz örnek dâhil) bu bölümü zaten çözüyorsa boşuna
  // yeni bir workflow tetiklenmez; oynatıcıya "hazırlanıyor" denir.
  // DB hatası burada yutulmaz: çağıran hata döndürsün, oynatıcı boşuna "hazırlanıyor" beklemesin.
  const locked = await acquireResolveLock(input.animeId, input.episode);
  if (!locked) return true;

  const body = JSON.stringify({
    ref: REF,
    inputs: {
      animeId: String(input.animeId),
      episode: String(input.episode),
      titles: JSON.stringify(input.titles.slice(0, 4)),
      matches: JSON.stringify((input.matches ?? []).slice(0, 6)),
      priority: JSON.stringify((input.priority ?? []).slice(0, 20)),
      skip: JSON.stringify((input.skip ?? []).slice(0, 20)),
    },
  });

  // GitHub ara sıra 5xx/bağlantı hatası veriyor; bir kez daha denenir.
  let response: Response | null = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    response = await fetch(
      `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`,
      {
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
      },
    ).catch(() => null);
    if (response?.ok || (response && response.status < 500)) break;
    if (attempt === 1) await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (!response?.ok) {
    // Tetiklenemedi: kilit bırakılır, bir sonraki istekte yeniden denenir.
    const detail = response ? `http ${response.status}` : "ağ hatası";
    const hint =
      response?.status === 401 || response?.status === 403
        ? " (PLAYER_GITHUB_TOKEN geçersiz/süresi dolmuş)"
        : "";
    console.error(`[player] workflow tetiklenemedi: ${detail}${hint} — ${REPO}/${WORKFLOW}`);
    await releaseResolveLock(input.animeId, input.episode).catch(() => undefined);
    return false;
  }
  // Teşhis: çalışma sonradan düşerse sebebi Vercel loglarında görünsün.
  void logLatestRun();
  return true;
}

/** Son workflow çalışmasının durumunu Vercel loglarına yazar (token zaten sunucuda). */
async function logLatestRun(): Promise<void> {
  if (!TOKEN) return;
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/runs?per_page=1`,
      {
        headers: {
          authorization: `Bearer ${TOKEN}`,
          accept: "application/vnd.github+json",
          "user-agent": "serialanime-player",
          "x-github-api-version": "2022-11-28",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!response.ok) return;
    const data = (await response.json()) as {
      workflow_runs?: {
        run_number?: number;
        status?: string;
        conclusion?: string | null;
        html_url?: string;
      }[];
    };
    const run = data.workflow_runs?.[0];
    if (run) {
      console.log(
        `[player] son çalışma: #${run.run_number ?? "?"} ${run.status ?? "?"}/${run.conclusion ?? "-"} ${run.html_url ?? ""}`,
      );
    }
  } catch {
    /* teşhis isteği başarısız olsa da akış devam eder */
  }
}

/**
 * Bu bölüm için workflow tetikleme hakkını alır. `false` dönerse başka bir istek zaten
 * çözümleme başlatmıştır (workflow çalışmaları sıraya girip beklemeyi uzatmasın).
 */
export async function acquireResolveLock(animeId: number, episode: number): Promise<boolean> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESOLVE_LOCK_MS);
  // Kaynak listesinin ömrü güvenlik payının altına indiyse adresler bayat: yeniden üretilmeli.
  const staleAfter = new Date(now.getTime() + STREAM_SAFETY_MARGIN_MS);
  const values = {
    provider: RESOLVE_LOCK,
    sources: [],
    expiresAt,
    resolvedAt: now,
    updatedAt: now,
  };

  // Kilit alınabilir:
  //  • Kayıt gerçek kaynak listesi taşıyor ve ömrü güvenlik payına indi → çözümleme çalışmıyor,
  //    kayıt bayat. Kilit yalnızca satır tamamen dolunca alınsaydı, bu 2 dakikada workflow hiç
  //    tetiklenmez ve oynatıcı boşuna "hazırlanıyor" dururdu.
  //  • Kayıt yarım kalmış bir kilit → yalnızca tamamen süresi dolduysa devralınır.
  const updated = await db
    .update(schema.playerStreamCache)
    .set(values)
    .where(
      and(
        eq(schema.playerStreamCache.animeId, animeId),
        eq(schema.playerStreamCache.episodeNumber, episode),
        or(
          and(ne(schema.playerStreamCache.provider, RESOLVE_LOCK), lt(schema.playerStreamCache.expiresAt, staleAfter)),
          and(eq(schema.playerStreamCache.provider, RESOLVE_LOCK), lt(schema.playerStreamCache.expiresAt, now)),
        ),
      ),
    )
    .returning({ animeId: schema.playerStreamCache.animeId });
  if (updated.length > 0) return true;

  // Hiç kayıt yoksa kilidi oluştur; aynı anda gelen istek varsa yarış kaybedilir.
  const inserted = await db
    .insert(schema.playerStreamCache)
    .values({ animeId, episodeNumber: episode, ...values })
    .onConflictDoNothing()
    .returning({ animeId: schema.playerStreamCache.animeId });
  return inserted.length > 0;
}

/** Tetikleme başarısız olursa kilit hemen bırakılır. */
async function releaseResolveLock(animeId: number, episode: number): Promise<void> {
  await db
    .update(schema.playerStreamCache)
    .set({ expiresAt: new Date(0) })
    .where(
      and(
        eq(schema.playerStreamCache.animeId, animeId),
        eq(schema.playerStreamCache.episodeNumber, episode),
        eq(schema.playerStreamCache.provider, RESOLVE_LOCK),
      ),
    );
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
