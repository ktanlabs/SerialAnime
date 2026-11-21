/**
 * DMCA yönetim akışı için E2E verisi (idempotent).
 *
 * Neden doğrudan veritabanı: karşı bildirim, hak sahibinin site dışından gönderdiği bir yazıdır ve
 * uygulamada henüz genel bir karşı bildirim formu yok; testte bu durumu yönetici işaretler. Betik
 * test kullanıcısına `moderator` rolünü verir (DMCA kuyruğu izni), kabul edilecek bir talep ve elle
 * kaldırılacak bir oynatma engeli yazar; temizlikte hepsini geri alır.
 *
 * Kullanım:
 *   node --import tsx scripts/e2e-dmca.mts hazirla|durum|temizle
 */
import { and, db, eq, inArray, schema, sql } from "@serialanime/db";
import { SYSTEM_ROLES } from "@serialanime/shared";

const ANILIST_ID = Number(process.env.E2E_DMCA_ANILIST_ID ?? 21); // One Piece
const EPISODE = Number(process.env.E2E_DMCA_EPISODE ?? 1);
/** Elle kaldırma testi ayrı bir bölümü kullanır ki talebe bağlı engelle karışmasın. */
const MANUAL_EPISODE = Number(process.env.E2E_DMCA_MANUAL_EPISODE ?? 2);
const COMPLAINANT_EMAIL = "e2e-hak-sahibi@serialanime.test";
const MANUAL_REASON = "E2E elle engel";
const SITE = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;
const TEST_EMAIL = (process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test").toLowerCase();

const komut = process.argv[2];

function uretimKorumasi(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("E2E DMCA verisi production ortamına yazılmaz.");
  }
}

async function testKullanicisi(): Promise<{ id: string } | null> {
  const [user] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, TEST_EMAIL))
    .limit(1);
  return user ?? null;
}

async function testAnimesi(): Promise<{ id: number; slug: string; displayTitle: string }> {
  const [anime] = await db
    .select({ id: schema.anime.id, slug: schema.anime.slug, displayTitle: schema.anime.displayTitle })
    .from(schema.anime)
    .where(eq(schema.anime.anilistId, ANILIST_ID))
    .limit(1);
  if (!anime) throw new Error(`Test animasyonu bulunamadı (anilistId ${ANILIST_ID}).`);
  return anime;
}

async function icerikTemizle(): Promise<void> {
  const anime = await testAnimesi();
  const requests = await db
    .select({ id: schema.dmcaRequest.id })
    .from(schema.dmcaRequest)
    .where(eq(schema.dmcaRequest.complainantEmail, COMPLAINANT_EMAIL));
  const ids = requests.map((row) => row.id);

  for (const id of ids) {
    await db
      .update(schema.videoSource)
      .set({ enabled: true, disabledReason: null, updatedAt: sql`now()` })
      .where(
        and(
          eq(schema.videoSource.enabled, false),
          eq(schema.videoSource.disabledReason, `DMCA talebi #${id}`),
        ),
      );
  }

  if (ids.length > 0) {
    await db.delete(schema.streamBlock).where(inArray(schema.streamBlock.dmcaRequestId, ids));
    await db.delete(schema.dmcaRequest).where(inArray(schema.dmcaRequest.id, ids));
  }
  await db
    .delete(schema.streamBlock)
    .where(and(eq(schema.streamBlock.animeId, anime.id), eq(schema.streamBlock.reason, MANUAL_REASON)));
}

async function rolVer(): Promise<void> {
  const moderator = SYSTEM_ROLES.find((role) => role.id === "moderator");
  if (!moderator) throw new Error("Moderatör rolü tanımlı değil.");
  await db
    .insert(schema.role)
    .values({ id: moderator.id, name: moderator.name, permissions: [...moderator.permissions], isSystem: true })
    .onConflictDoNothing();

  const user = await testKullanicisi();
  if (!user) throw new Error("E2E test kullanıcısı yok; önce `pnpm e2e:seed` çalıştır.");
  await db.insert(schema.userRole).values({ userId: user.id, roleId: moderator.id }).onConflictDoNothing();
}

async function rolAl(): Promise<void> {
  const user = await testKullanicisi();
  if (!user) return;
  await db
    .delete(schema.userRole)
    .where(and(eq(schema.userRole.userId, user.id), eq(schema.userRole.roleId, "moderator")));
}

async function hazirla(): Promise<void> {
  uretimKorumasi();
  await rolVer();
  await icerikTemizle();

  const anime = await testAnimesi();
  const [request] = await db
    .insert(schema.dmcaRequest)
    .values({
      complainantName: "E2E Hak Sahibi",
      complainantEmail: COMPLAINANT_EMAIL,
      copyrightedWork: "E2E Test Eseri",
      // Adres test sunucusunun kendi kökeniyle yazılmalı: hedef çıkarımı site host'una bakar.
      infringingLocation: `${SITE}/anime/${anime.slug}/bolum/${EPISODE}`,
      signature: "E2E Hak Sahibi",
    })
    .returning({ id: schema.dmcaRequest.id });

  await db
    .insert(schema.streamBlock)
    .values({ animeId: anime.id, episodeNumber: MANUAL_EPISODE, reason: MANUAL_REASON })
    .onConflictDoNothing();

  console.log(
    JSON.stringify({
      animeId: anime.id,
      slug: anime.slug,
      requestId: request?.id ?? null,
      episode: EPISODE,
      manualEpisode: MANUAL_EPISODE,
    }),
  );
}

async function durum(): Promise<void> {
  const anime = await testAnimesi();
  const blocks = await db
    .select({
      id: schema.streamBlock.id,
      episodeNumber: schema.streamBlock.episodeNumber,
      reason: schema.streamBlock.reason,
      dmcaRequestId: schema.streamBlock.dmcaRequestId,
    })
    .from(schema.streamBlock)
    .where(eq(schema.streamBlock.animeId, anime.id));

  const requests = await db
    .select({ id: schema.dmcaRequest.id, status: schema.dmcaRequest.status })
    .from(schema.dmcaRequest)
    .where(eq(schema.dmcaRequest.complainantEmail, COMPLAINANT_EMAIL));

  console.log(JSON.stringify({ animeId: anime.id, blocks, requests }));
}

async function temizle(): Promise<void> {
  uretimKorumasi();
  await icerikTemizle();
  await rolAl();
  console.log("[e2e] DMCA test verisi ve moderatör rolü temizlendi");
}

switch (komut) {
  case "hazirla":
    await hazirla();
    break;
  case "durum":
    await durum();
    break;
  case "temizle":
    await temizle();
    break;
  default:
    console.error("Kullanım: e2e-dmca.mts hazirla|durum|temizle");
    process.exitCode = 1;
}

await db.$client.end();
