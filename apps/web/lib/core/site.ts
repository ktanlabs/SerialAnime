/**
 * Proje iptal bayrağı — TEK ANAHTAR.
 * `true` iken proxy her adresi `/iptal` kapanış sayfasına yönlendirir, kök düzen uygulama
 * kabuğunu (üst/alt çubuk, katmanlar, yoklamalar) hiç kurmaz. Proje yeniden açılacaksa
 * yalnızca burası `false` yapılır; başka hiçbir dosya değişmez.
 */
export const SITE_CLOSED = false;

export const SITE_NAME = "SerialAnime";
export const SITE_DESCRIPTION =
  "Anime günlüğün ve topluluğun: izle, puanla, listele, tartış, arkadaşlarınla paylaş.";

const ON_VERCEL = process.env.VERCEL === "1";

/** "site.com" ya da "https://site.com/yol" → "https://site.com"; geçersizse null. */
function toOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).origin;
  } catch {
    return null;
  }
}

/** Vercel'de yanlışlıkla kalmış localhost değerleri yok sayılır. */
function explicitOrigin(value: string | undefined): string | null {
  const origin = toOrigin(value);
  if (origin && ON_VERCEL && /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin)) return null;
  return origin;
}

/**
 * Sitenin kanonik adresi. HİÇBİR ortam değişkeni elle tanımlanmak zorunda değil: Vercel'in kendi sistem
 * değişkenlerinden bulunur (production → projenin production alan adı, preview → o dağıtımın adresi).
 * İstenirse `NEXT_PUBLIC_SITE_URL` (ya da `BETTER_AUTH_URL`) ile ezilebilir. Yalnızca Vercel dışında
 * (ör. Codespaces) localhost'a düşer.
 */
export const SITE_URL =
  explicitOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
  explicitOrigin(process.env.BETTER_AUTH_URL) ??
  toOrigin(process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL) ??
  "http://localhost:3000";

/** Better Auth'un güvendiği adresler: aynı dağıtıma farklı alan adlarından (özel alan adı, vercel.app, branch) gelen istekler. */
export const TRUSTED_ORIGINS: string[] = [
  ...new Set(
    [
      SITE_URL,
      explicitOrigin(process.env.BETTER_AUTH_URL),
      toOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
      toOrigin(process.env.VERCEL_URL),
      toOrigin(process.env.VERCEL_BRANCH_URL),
    ].filter((origin): origin is string => origin !== null),
  ),
];

/**
 * Yalnızca gerçek production dağıtımı indekslenir; preview'lar `noindex` kalır.
 * Vercel'de `VERCEL_ENV=production` yeterlidir. Cloudflare Workers'ta bu değişken yoktur;
 * orada `SITE_ENV=production` (ya da `preview`) ile açıkça belirtilebilir. Belirtilmemişse
 * production build + localhost olmayan site adresi production sayılır.
 */
const SITE_ENV = process.env.SITE_ENV?.trim().toLowerCase();
const IS_LOCAL_SITE_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(SITE_URL);
export const IS_PRODUCTION_DEPLOY =
  SITE_ENV === "production" ||
  (SITE_ENV !== "preview" &&
    (process.env.VERCEL_ENV === "production" || (process.env.NODE_ENV === "production" && !IS_LOCAL_SITE_URL)));
