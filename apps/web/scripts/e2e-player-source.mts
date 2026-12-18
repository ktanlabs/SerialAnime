/**
 * Oynatıcı E2E testi için geçici akış kaynağı.
 *
 * Gerçek kaynaklar weeb-cli + GitHub Actions köprüsüyle çözülür; köprü anahtarı olmadan
 * (`PLAYER_GITHUB_TOKEN`) oynatıcı hiçbir zaman medya alamıyor. Oynatıcıyı yine de gerçek bir
 * videoyla doğrulamak için bu betik `player_stream_cache` tablosuna imzalı proxy üzerinden
 * servis edilecek geçici bir MP4 yazar; test bitince satırı siler.
 *
 * Kullanım:
 *   node --import tsx scripts/e2e-player-source.mts ac|kapat|durum
 */
import { and, db, eq, schema } from "@serialanime/db";

const ANIME_ID_ENV = process.env.E2E_PLAYER_ANIME_ID
  ? Number(process.env.E2E_PLAYER_ANIME_ID)
  : null;
const ANILIST_ID = Number(process.env.E2E_PLAYER_ANILIST_ID ?? 21); // One Piece
const EPISODE = Number(process.env.E2E_PLAYER_EPISODE ?? 1);

/** Anime veritabanı kimliğini ortamdan ya da AniList kimliğinden çözer; sabit kimlik ortama bağlı kalmasın. */
async function animeId(): Promise<number> {
  if (ANIME_ID_ENV !== null) return ANIME_ID_ENV;
  const [row] = await db
    .select({ id: schema.anime.id })
    .from(schema.anime)
    .where(eq(schema.anime.anilistId, ANILIST_ID))
    .limit(1);
  if (!row) throw new Error(`Test animesi bulunamadı (anilistId ${ANILIST_ID}).`);
  return row.id;
}
const MEDIA_URL =
  process.env.E2E_PLAYER_MEDIA_URL ??
  // Range isteklerini destekleyen, herkese açık kısa bir MP4 (~46 sn).
  "https://vjs.zencdn.net/v/oceans.mp4";
const PROVIDER = "e2e-test";
const EMAIL = (process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test").toLowerCase();

const komut = process.argv[2];

async function testKullanicisi(): Promise<{ id: string } | null> {
  const [user] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, EMAIL))
    .limit(1);
  return user ?? null;
}

async function ilerlemeyiSil(userId: string): Promise<void> {
  const id = await animeId();
  await db
    .delete(schema.watchProgress)
    .where(
      and(
        eq(schema.watchProgress.userId, userId),
        eq(schema.watchProgress.animeId, id),
        eq(schema.watchProgress.episodeNumber, EPISODE),
      ),
    );
}

async function kaynakEkle(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Oynatıcı test kaynağı production ortamına yazılmaz.");
  }

  const id = await animeId();
  await db
    .insert(schema.playerStreamCache)
    .values({
      animeId: id,
      episodeNumber: EPISODE,
      provider: PROVIDER,
      sources: [{ url: MEDIA_URL, type: "file", server: PROVIDER, quality: null }],
      resolvedAt: new Date(),
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    })
    .onConflictDoUpdate({
      target: [schema.playerStreamCache.animeId, schema.playerStreamCache.episodeNumber],
      set: {
        provider: PROVIDER,
        sources: [{ url: MEDIA_URL, type: "file", server: PROVIDER, quality: null }],
        resolvedAt: new Date(),
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        updatedAt: new Date(),
      },
    });

  // Test her koşuda sıfırdan başlasın: önceki koşudan kalan ilerleme "kaldığı yerden devam"ı bozar.
  const user = await testKullanicisi();
  if (user) await ilerlemeyiSil(user.id);

  console.log(`[e2e] geçici oynatıcı kaynağı eklendi (anime ${id}, bölüm ${EPISODE})`);
}

async function kaynakKaldir(): Promise<void> {
  const id = await animeId();
  await db
    .delete(schema.playerStreamCache)
    .where(
      and(
        eq(schema.playerStreamCache.animeId, id),
        eq(schema.playerStreamCache.episodeNumber, EPISODE),
        eq(schema.playerStreamCache.provider, PROVIDER),
      ),
    );

  const user = await testKullanicisi();
  if (user) await ilerlemeyiSil(user.id);

  console.log("[e2e] geçici oynatıcı kaynağı ve test ilerlemesi kaldırıldı");
}

/**
 * Bölümü hak sahibi talebiyle kaldırılmış gibi engeller (`stream_blocks`).
 * DMCA akışının oynatmayı gerçekten durdurduğunu test etmek için kullanılır.
 */
async function engelle(): Promise<void> {
  const id = await animeId();
  await db
    .insert(schema.streamBlock)
    .values({ animeId: id, episodeNumber: EPISODE, reason: "E2E testi" })
    .onConflictDoNothing();
  console.log(`[e2e] bölüm engellendi (anime ${id}, bölüm ${EPISODE})`);
}

async function engeliKaldir(): Promise<void> {
  const id = await animeId();
  await db
    .delete(schema.streamBlock)
    .where(
      and(
        eq(schema.streamBlock.animeId, id),
        eq(schema.streamBlock.episodeNumber, EPISODE),
      ),
    );
  console.log("[e2e] engel kaldırıldı");
}

async function durum(): Promise<void> {
  const user = await testKullanicisi();
  if (!user) {
    console.log(JSON.stringify({ positionSec: null, durationSec: null }));
    return;
  }
  const id = await animeId();
  const [row] = await db
    .select({
      positionSec: schema.watchProgress.positionSec,
      durationSec: schema.watchProgress.durationSec,
      completed: schema.watchProgress.completed,
    })
    .from(schema.watchProgress)
    .where(
      and(
        eq(schema.watchProgress.userId, user.id),
        eq(schema.watchProgress.animeId, id),
        eq(schema.watchProgress.episodeNumber, EPISODE),
      ),
    )
    .limit(1);

  console.log(JSON.stringify(row ?? { positionSec: null, durationSec: null }));
}

switch (komut) {
  case "ac":
    await kaynakEkle();
    break;
  case "kapat":
    await kaynakKaldir();
    break;
  case "durum":
    await durum();
    break;
  case "engelle":
    await engelle();
    break;
  case "engeli-kaldir":
    await engeliKaldir();
    break;
  default:
    console.error("Kullanım: e2e-player-source.mts ac|kapat|durum|engelle|engeli-kaldir");
    process.exitCode = 1;
}

await db.$client.end();
