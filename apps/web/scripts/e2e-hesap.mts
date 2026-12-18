/**
 * Hesap yaşam döngüsü (dondurma, silme, ban, itiraz) E2E testlerinin verisini yönetir.
 *
 * Ana test kullanıcısına (`e2e@serialanime.test`) dokunmaz; ayrı bir `e2e_hesap` hesabı
 * kullanır. Silme tamamlanınca hesap anonimleştirildiği için her testten önce yeniden kurulur.
 *
 * Kullanım:
 *   node --import tsx scripts/e2e-hesap.mts hazirla
 *   node --import tsx scripts/e2e-hesap.mts ban temp_ban "gerekçe" 60
 *   node --import tsx scripts/e2e-hesap.mts suresi-doldu
 *   node --import tsx scripts/e2e-hesap.mts silme-suresi-doldu
 *   node --import tsx scripts/e2e-hesap.mts durum
 *   node --import tsx scripts/e2e-hesap.mts temizle
 *   node --import tsx scripts/e2e-hesap.mts kayit-dogrula <eposta>
 *   node --import tsx scripts/e2e-hesap.mts kayit-sil <eposta>
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, db, eq, inArray, or, schema, sql } from "@serialanime/db";

const HESAP = {
  email: "e2e-hesap@serialanime.test",
  username: "e2e_hesap",
  name: "E2E Hesap",
  password: "E2E-Hesap-Sifre-2026",
};
const SOHBET = {
  email: "e2e-sohbet@serialanime.test",
  username: "e2e_sohbet",
  name: "E2E Sohbet",
  password: "E2E-Sohbet-Sifre-2026",
};
const ANA_EPOSTA = (process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test").toLowerCase();

if (process.env.NODE_ENV === "production") {
  throw new Error("E2E hesap betiği production ortamında çalıştırılmaz.");
}

const komut = process.argv[2];

async function kullaniciBul(
  eposta: string,
  kullaniciAdi?: string,
): Promise<{ id: string } | null> {
  const [row] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(
      kullaniciAdi
        ? or(eq(schema.user.email, eposta), eq(schema.user.username, kullaniciAdi))
        : eq(schema.user.email, eposta),
    )
    .limit(1);
  return row ?? null;
}

async function kullaniciHazirla(profil: typeof HESAP): Promise<{ id: string }> {
  const passwordHash = await hashPassword(profil.password);
  const mevcut = await kullaniciBul(profil.email, profil.username);
  let userId = mevcut?.id;

  if (!userId) {
    userId = randomUUID();
    await db.insert(schema.user).values({
      id: userId,
      name: profil.name,
      email: profil.email,
      emailVerified: true,
      username: profil.username,
      displayUsername: profil.username,
      birthDate: "1990-01-01",
      onboardingCompleted: true,
      genrePreferencesAt: new Date(),
    });
  } else {
    await db
      .update(schema.user)
      .set({
        name: profil.name,
        email: profil.email,
        emailVerified: true,
        username: profil.username,
        displayUsername: profil.username,
        birthDate: "1990-01-01",
        onboardingCompleted: true,
        genrePreferencesAt: new Date(),
        frozenAt: null,
        deletionRequestedAt: null,
        deletedAt: null,
        bio: null,
        image: null,
        updatedAt: sql`now()`,
      })
      .where(eq(schema.user.id, userId));
  }

  await db.delete(schema.session).where(eq(schema.session.userId, userId));

  const [credential] = await db
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")))
    .limit(1);

  if (credential) {
    await db
      .update(schema.account)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(eq(schema.account.id, credential.id));
  } else {
    await db.insert(schema.account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
  }

  return { id: userId };
}

async function sohbetleriTemizle(hesapId: string, sohbetId: string): Promise<void> {
  const hesapSatirlari = await db
    .select({ conversationId: schema.conversationMember.conversationId })
    .from(schema.conversationMember)
    .where(inArray(schema.conversationMember.userId, [hesapId, sohbetId]));
  const sayim = new Map<string, Set<string>>();
  for (const satir of hesapSatirlari) {
    // Aynı konuşmanın iki üyesi de listede mi? Yalnızca ikisini birlikte içerenleri sil.
    sayim.set(satir.conversationId, new Set());
  }
  if (sayim.size === 0) return;
  const uyeler = await db
    .select({
      conversationId: schema.conversationMember.conversationId,
      userId: schema.conversationMember.userId,
    })
    .from(schema.conversationMember)
    .where(inArray(schema.conversationMember.conversationId, [...sayim.keys()]));
  for (const uye of uyeler) {
    if (uye.userId === hesapId || uye.userId === sohbetId) {
      sayim.get(uye.conversationId)?.add(uye.userId);
    }
  }
  const hedef = [...sayim.entries()]
    .filter(([, kume]) => kume.has(hesapId) && kume.has(sohbetId))
    .map(([id]) => id);
  if (hedef.length > 0) {
    await db.delete(schema.conversation).where(inArray(schema.conversation.id, hedef));
  }
}

async function hazirla(): Promise<{ hesapId: string; sohbetId: string }> {
  const hesap = await kullaniciHazirla(HESAP);
  const sohbet = await kullaniciHazirla(SOHBET);
  await db.delete(schema.userSanction).where(eq(schema.userSanction.userId, hesap.id));
  await sohbetleriTemizle(hesap.id, sohbet.id);
  return { hesapId: hesap.id, sohbetId: sohbet.id };
}

async function durum() {
  const hesap = await kullaniciBul(HESAP.email, HESAP.username);
  if (!hesap) return { user: null, sanctions: [] };
  const [row] = await db
    .select({
      id: schema.user.id,
      email: schema.user.email,
      username: schema.user.username,
      frozenAt: schema.user.frozenAt,
      deletionRequestedAt: schema.user.deletionRequestedAt,
      deletedAt: schema.user.deletedAt,
      bio: schema.user.bio,
    })
    .from(schema.user)
    .where(eq(schema.user.id, hesap.id))
    .limit(1);
  const sanctions = await db
    .select({
      id: schema.userSanction.id,
      type: schema.userSanction.type,
      reason: schema.userSanction.reason,
      expiresAt: schema.userSanction.expiresAt,
      revokedAt: schema.userSanction.revokedAt,
      appealStatus: schema.userSanction.appealStatus,
    })
    .from(schema.userSanction)
    .where(eq(schema.userSanction.userId, hesap.id));
  return { user: row ?? null, sanctions };
}

async function main(): Promise<void> {
  switch (komut) {
    case "hazirla":
    case "temizle": {
      const { hesapId } = await hazirla();
      console.log(`[e2e] hesap hazır: ${hesapId}`);
      break;
    }
    case "ban": {
      const tur = process.argv[3];
      const neden = process.argv[4] ?? "E2E yaptırımı";
      const dakika = Number(process.argv[5] ?? "60");
      if (!tur) throw new Error("Ban türü gerekli.");
      const hesap = await kullaniciHazirla(HESAP);
      const ana = (await kullaniciBul(ANA_EPOSTA)) ?? hesap;
      await db.delete(schema.userSanction).where(eq(schema.userSanction.userId, hesap.id));
      const expiresAt =
        tur === "temp_ban" || tur === "chat_ban" || tur === "mute"
          ? new Date(Date.now() + dakika * 60_000)
          : null;
      const [row] = await db
        .insert(schema.userSanction)
        .values({ userId: hesap.id, type: tur, reason: neden, issuedBy: ana.id, expiresAt })
        .returning({ id: schema.userSanction.id });
      console.log(JSON.stringify({ id: row?.id ?? null }));
      break;
    }
    case "suresi-doldu": {
      const hesap = await kullaniciBul(HESAP.email);
      if (!hesap) throw new Error("E2E hesabı yok.");
      await db
        .update(schema.userSanction)
        .set({ expiresAt: sql`now() - interval '1 minute'` })
        .where(
          and(
            eq(schema.userSanction.userId, hesap.id),
            sql`${schema.userSanction.revokedAt} is null`,
            sql`${schema.userSanction.expiresAt} is not null`,
          ),
        );
      console.log("[e2e] süreli yaptırımın süresi doldu");
      break;
    }
    case "silme-suresi-doldu": {
      const hesap = await kullaniciBul(HESAP.email);
      if (!hesap) throw new Error("E2E hesabı yok.");
      await db
        .update(schema.user)
        .set({ deletionRequestedAt: sql`now() - interval '15 days'`, updatedAt: sql`now()` })
        .where(eq(schema.user.id, hesap.id));
      console.log("[e2e] silme bekleme süresi doldu");
      break;
    }
    case "durum": {
      console.log(JSON.stringify(await durum()));
      break;
    }
    case "kayit-dogrula": {
      const eposta = (process.argv[3] ?? "").toLowerCase();
      if (!eposta) throw new Error("E-posta gerekli.");
      await db
        .update(schema.user)
        .set({ emailVerified: true })
        .where(eq(schema.user.email, eposta));
      console.log(`[e2e] e-posta doğrulandı: ${eposta}`);
      break;
    }
    case "kayit-sil": {
      const eposta = (process.argv[3] ?? "").toLowerCase();
      if (!eposta) throw new Error("E-posta gerekli.");
      const kullanici = await kullaniciBul(eposta);
      if (kullanici) {
        await db.delete(schema.user).where(eq(schema.user.id, kullanici.id));
      }
      console.log(`[e2e] kayıt silindi: ${eposta}`);
      break;
    }
    default:
      console.error(
        "Kullanım: e2e-hesap.mts hazirla|temizle|ban <tür> <neden> [dakika]|suresi-doldu|silme-suresi-doldu|durum|kayit-dogrula <eposta>|kayit-sil <eposta>",
      );
      process.exitCode = 1;
  }
}

await main();
await db.$client.end();
