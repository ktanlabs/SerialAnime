import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { passkey } from "@better-auth/passkey";
import { bearer, haveIBeenPwned, username } from "better-auth/plugins";
import { db, schema } from "@serialanime/db";
import {
  BIRTH_STEP_ERROR_MESSAGES,
  PASSWORD_MAX,
  PASSWORD_MIN,
  validateBirthStep,
  validateUsername,
} from "@serialanime/shared";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { sendEmail } from "@/lib/core/email";
import { SITE_URL, TRUSTED_ORIGINS } from "@/lib/core/site";
import { isFeatureEnabled } from "@/lib/system/flags";

/**
 * Kimlik doğrulama (Modül 1 + 18).
 *
 * Bu dosya bilerek `server-only` içermez: Better Auth CLI (`pnpm auth:generate`) yapılandırmayı
 * Next.js dışında yükler. İstemciye sızması `@serialanime/db` içe aktarımıyla zaten derleme hatası verir.
 *
 * DOĞRULAMA NOTU: Better Auth API'si sürümler arasında değişebiliyor. Bu dosya `pnpm install`
 * sonrası Better Auth'un güncel dokümanına karşı kontrol edilmelidir. Özellikle: `drizzleAdapter`
 * içe aktarma yolu, `username` eklentisi seçenekleri ve `databaseHooks` imzası.
 */
export const auth = betterAuth({
  // Adres Vercel'in sistem değişkenlerinden otomatik bulunur (bkz. lib/core/site.ts); elle env gerekmez.
  baseURL: SITE_URL,
  trustedOrigins: TRUSTED_ORIGINS,
  secret: process.env.BETTER_AUTH_SECRET,

  database: drizzleAdapter(db, { provider: "pg", schema }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN,
    maxPasswordLength: PASSWORD_MAX,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "SerialAnime şifreni sıfırla",
        text: `Şifreni sıfırlamak için bu bağlantıyı aç:\n\n${url}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "SerialAnime e-posta adresini doğrula",
        text: `E-posta adresini doğrulamak için:\n\n${url}\n\nBu işlemi sen başlatmadıysan bu e-postayı yok sayabilirsin.`,
      });
    },
  },

  user: {
    // E-posta değiştirme iki aşamalıdır: onay bağlantısı MEVCUT adrese gider; onaylanınca yeni adrese doğrulama
    // (`emailVerification.sendVerificationEmail`) gider ve adres o doğrulanınca değişir.
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        await sendEmail({
          to: user.email,
          subject: "SerialAnime e-posta değişikliğini onayla",
          text: `Hesabının e-posta adresini ${newEmail} olarak değiştirme isteği aldık. Onaylamak için:\n\n${url}\n\nBu isteği sen yapmadıysan bağlantıya tıklama ve şifreni hemen değiştir.`,
        });
      },
    },
    additionalFields: {
      // Kayıtta istemciden gelir; sunucuda `databaseHooks` ile yeniden doğrulanır.
      birthDate: { type: "string", required: true, input: true },
      // Yalnızca yetişkinler için ayrı bir uç noktadan değişir (app/api/settings/adult-content).
      adultContentEnabled: { type: "boolean", required: false, defaultValue: false, input: false },
      // Google ile gelen hesap doğum tarihi/kullanıcı adını `/hesabi-tamamla`da verene kadar false (bkz. databaseHooks).
      onboardingCompleted: { type: "boolean", required: false, defaultValue: true, input: false },
      // Gizli hesap: ayrı uç noktadan değişir (app/api/settings/privacy) — kapatınca bekleyen istekler onaylanır.
      isPrivate: { type: "boolean", required: false, defaultValue: false, input: false },
      bio: { type: "string", required: false, input: false },
      showOnlineStatus: { type: "boolean", required: false, defaultValue: true, input: false },
      autoSkipIntro: { type: "boolean", required: false, defaultValue: false, input: false },
      autoplayNextEpisode: { type: "boolean", required: false, defaultValue: true, input: false },
      wrappedPublic: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },

  // Google ile giriş: yalnızca GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET tanımlıysa etkin. Yönlendirme adresi: <site>/api/auth/callback/google
  ...(isGoogleEnabled()
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
          },
        },
      }
    : {}),

  databaseHooks: {
    user: {
      create: {
        before: async (newUser, context) => {
          // Acil durum anahtarı: Moderasyon Paneli → Özellik bayrakları → "Yeni kayıtlar".
          if (!(await isFeatureEnabled("signups_enabled"))) {
            throw new APIError("FORBIDDEN", {
              message: "Yeni kayıtlar şu an geçici olarak kapalı. Lütfen daha sonra tekrar dene.",
            });
          }
          // Sosyal girişle (Google) gelen yeni hesapta doğum tarihi yoktur. Yaş kapısı atlanamaz: hesap, bugünün tarihiyle
          // (yaş 0 → 18+ içerik asla açılmaz) ve `onboardingCompleted: false` ile oluşur; bu bayrak açıkken hesap platformda
          // kimliksiz sayılır (`sessionUserFromHeaders`) ve gerçek doğum tarihi/kullanıcı adı `/hesabi-tamamla`da alınır
          // (13 yaş altı bulunursa hesap silinir). Yol sunucu tarafından belirlenir; istemci bunu taklit edemez.
          const rawBirthDate = (newUser as { birthDate?: unknown }).birthDate;
          const missingBirthDate =
            rawBirthDate === undefined || rawBirthDate === null || rawBirthDate === "";
          // DOĞUM TARİHİ YOKSA HESAP SOSYAL GİRİŞLE GELMİŞTİR (Google). Kararı istek yoluna göre vermek
          // kırılgandı: Better Auth sürümleri farklı yol bildirebiliyor ve yol eşleşmediğinde Google
          // girişi "geçersiz doğum tarihi" hatasıyla düşüyordu. E-posta/şifre kaydı doğum tarihini
          // ZORUNLU gönderdiği için burada eksik olması tek anlama gelir.
          if (missingBirthDate) {
            return {
              data: {
                ...newUser,
                birthDate: new Date().toISOString().slice(0, 10),
                onboardingCompleted: false,
              },
            };
          }
          void context;
          // İstemciye güvenilmez: 13 yaş sınırı ve doğum tarihi geçerliliği burada zorlanır.
          // (Kullanıcı adını `username` eklentisi kendi `usernameValidator`ı ile doğrular.)
          const birth = validateBirthStep(
            String((newUser as { birthDate?: unknown }).birthDate ?? ""),
          );
          if (!birth.ok) {
            throw new APIError("BAD_REQUEST", { message: BIRTH_STEP_ERROR_MESSAGES[birth.error] });
          }
          return { data: { ...newUser, birthDate: birth.value.birthDate } };
        },
      },
      update: {
        before: async (changes) => {
          // Yaş kapısını atlatmanın yolu doğum tarihini sonradan değiştirmektir: kapalı.
          // (Yanlış girilen tarih yalnızca destek akışıyla düzeltilir.)
          if ("birthDate" in changes) {
            throw new APIError("BAD_REQUEST", { message: "Doğum tarihi sonradan değiştirilemez." });
          }
          return { data: changes };
        },
      },
    },
  },

  plugins: [
    username({ usernameValidator: (value) => validateUsername(value).ok }),
    /*
     * Native istemciler (Android uygulaması / Android TV) httpOnly çerez taşıyamaz. Bearer eklentisi
     * `Authorization: Bearer <token>` başlığını aynı oturum olarak kabul eder; web istemcisi çerezle
     * çalışmaya devam eder — davranış değişmez, yalnızca ikinci bir kimlik taşıma yolu açılır.
     * Token giriş yanıtının `set-auth-token` başlığında döner (bkz. lib/app/client.ts).
     */
    bearer(),
    // Sızdırılmış şifreleri sunucuda reddeder (k-anonymity; yalnızca özetin ilk 5 hanesi gönderilir).
    haveIBeenPwned({
      customPasswordCompromisedMessage:
        "Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.",
    }),
    // Next.js çerez entegrasyonu — diziye EN SON eklenmeli.
    // Geçiş anahtarları (WebAuthn). rpID: bu dağıtımın alan adı (production'da özel alan adı, preview'da vercel.app adresi).
    passkey({ rpID: new URL(SITE_URL).hostname, rpName: "SerialAnime" }),
    //
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
