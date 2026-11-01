import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { haveIBeenPwned, username } from "better-auth/plugins";
import { db, schema } from "@serialanime/db";
import {
  BIRTH_STEP_ERROR_MESSAGES,
  PASSWORD_MAX,
  PASSWORD_MIN,
  validateBirthStep,
  validateUsername,
} from "@serialanime/shared";
import { sendEmail } from "@/lib/core/email";
import { SITE_URL, TRUSTED_ORIGINS } from "@/lib/core/site";

/**
 * Kimlik doğrulama (Modül 1 + 18).
 *
 * Bu dosya bilerek `server-only` içermez: Better Auth CLI (`pnpm auth:generate`) yapılandırmayı
 * Next.js dışında yükler. İstemciye sızması `@serialanime/db` içe aktarımıyla zaten derleme hatası verir.
 *
 * DOĞRULAMA NOTU: Better Auth API'si sürümler arasında değişebiliyor. Bu dosya `pnpm install`
 * sonrası güncel dokümana karşı kontrol edilmelidir (docs/adr/0003). Özellikle: `drizzleAdapter`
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
        text: `Hesabını etkinleştirmek için e-posta adresini doğrula:\n\n${url}\n\nBu hesabı sen açmadıysan bu e-postayı yok sayabilirsin.`,
      });
    },
  },

  user: {
    additionalFields: {
      // Kayıtta istemciden gelir; sunucuda `databaseHooks` ile yeniden doğrulanır.
      birthDate: { type: "string", required: true, input: true },
      // Yalnızca yetişkinler için ayrı bir uç noktadan değişir (app/api/settings/adult-content).
      adultContentEnabled: { type: "boolean", required: false, defaultValue: false, input: false },
      // Gizli hesap: ayrı uç noktadan değişir (app/api/settings/privacy) — kapatınca bekleyen istekler onaylanır.
      isPrivate: { type: "boolean", required: false, defaultValue: false, input: false },
      bio: { type: "string", required: false, input: false },
      showOnlineStatus: { type: "boolean", required: false, defaultValue: true, input: false },
      autoSkipIntro: { type: "boolean", required: false, defaultValue: false, input: false },
      autoplayNextEpisode: { type: "boolean", required: false, defaultValue: true, input: false },
      wrappedPublic: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => {
          // İstemciye güvenilmez: 13 yaş sınırı ve doğum tarihi geçerliliği burada zorlanır.
          // (Kullanıcı adını `username` eklentisi kendi `usernameValidator`ı ile doğrular.)
          const birth = validateBirthStep(String((newUser as { birthDate?: unknown }).birthDate ?? ""));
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
    // Sızdırılmış şifreleri sunucuda reddeder (k-anonymity; yalnızca özetin ilk 5 hanesi gönderilir).
    haveIBeenPwned({ customPasswordCompromisedMessage: "Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç." }),
    // Next.js çerez entegrasyonu — diziye EN SON eklenmeli.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
