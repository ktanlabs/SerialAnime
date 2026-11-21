/**
 * Onboarding E2E testinin kullanıcı durumunu yönetir.
 *
 *   node --import tsx scripts/e2e-onboarding.mts sifirla   → tercih adımı yeniden sorulur
 *   node --import tsx scripts/e2e-onboarding.mts tamamla   → adım tamamlanmış sayılır (diğer testler etkilenmesin)
 */
import { db, eq, schema } from "@serialanime/db";

const EMAIL = (process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test").toLowerCase();
const komut = process.argv[2];

if (process.env.NODE_ENV === "production") {
  throw new Error("E2E onboarding betiği production ortamında çalıştırılmaz.");
}

const [user] = await db
  .select({ id: schema.user.id })
  .from(schema.user)
  .where(eq(schema.user.email, EMAIL))
  .limit(1);

if (!user) throw new Error(`Test kullanıcısı bulunamadı: ${EMAIL}`);

switch (komut) {
  case "sifirla":
    await db
      .update(schema.user)
      .set({ preferredGenres: [], genrePreferencesAt: null })
      .where(eq(schema.user.id, user.id));
    console.log("[e2e] onboarding durumu sıfırlandı");
    break;
  case "tamamla":
    await db
      .update(schema.user)
      .set({ preferredGenres: [], genrePreferencesAt: new Date() })
      .where(eq(schema.user.id, user.id));
    console.log("[e2e] onboarding tamamlanmış sayıldı");
    break;
  default:
    console.error("Kullanım: e2e-onboarding.mts sifirla|tamamla");
    process.exitCode = 1;
}

await db.$client.end();
