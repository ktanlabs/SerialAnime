/**
 * E2E testleri için doğrulanmış test kullanıcısı oluşturur (idempotent).
 *
 * Neden doğrudan veritabanı: kayıt akışı e-posta doğrulaması istiyor
 * (`requireEmailVerification: true`) ve yerelde `RESEND_API_KEY` yok. E2E'nin oturum açabilmesi
 * için e-postası doğrulanmış bir hesap gerekiyor; bu betik yalnızca test kullanıcısını yazar,
 * uygulama kodunu veya doğrulama kuralını değiştirmez.
 *
 * Kullanım: `pnpm --filter @serialanime/web e2e:seed` (kök `.env` dosyasını okur).
 * Değerler `E2E_USER_EMAIL`, `E2E_USERNAME`, `E2E_USER_PASSWORD` ile değiştirilebilir.
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db, eq, schema } from "@serialanime/db";

const EMAIL = (process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test").toLowerCase();
const USERNAME = (process.env.E2E_USERNAME ?? "e2e_test").toLowerCase();
const PASSWORD = process.env.E2E_USER_PASSWORD ?? "E2E-Test-Sifre-2026";
const NAME = "E2E Test Kullanıcısı";

async function main(): Promise<void> {
  // Üretim veritabanına bilinen şifreli bir hesap yazılmasını engelle.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "E2E test kullanıcısı production ortamında oluşturulmaz (NODE_ENV=production).",
    );
  }

  const passwordHash = await hashPassword(PASSWORD);

  const [existingUser] = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, EMAIL))
    .limit(1);

  let userId = existingUser?.id;

  if (!userId) {
    userId = randomUUID();
    await db.insert(schema.user).values({
      id: userId,
      name: NAME,
      email: EMAIL,
      emailVerified: true,
      username: USERNAME,
      displayUsername: USERNAME,
      // 13 yaş kapısı: yetişkin olmayan bir hesap testleri yaş sınırı akışına sokardı.
      birthDate: "1990-01-01",
      onboardingCompleted: true,
      // Tür tercihi adımı testlerde atlanmış sayılır; onboarding testi bunu kendi sıfırlar.
      genrePreferencesAt: new Date(),
    });
  } else {
    // Önceki koşudan kalmış olabilecek durumları sıfırla (donmuş hesap, doğrulanmamış e-posta).
    await db
      .update(schema.user)
      .set({ emailVerified: true, frozenAt: null, onboardingCompleted: true })
      .where(eq(schema.user.id, userId));
  }

  const [credential] = await db
    .select()
    .from(schema.account)
    .where(eq(schema.account.userId, userId))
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

  console.log(`[e2e] test kullanıcısı hazır: ${EMAIL} (@${USERNAME})`);
}

await main();

// Neon havuzu açık kalırsa betik süreci asılı bırakır; bağlantıyı kapatıp çık.
await db.$client.end();
