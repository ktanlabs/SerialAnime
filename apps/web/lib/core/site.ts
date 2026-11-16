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

/**
 * Capacitor kabuklarının sabit kaynakları: Android WebView `https://localhost`, iOS `capacitor://localhost`.
 * Uygulama siteyle çerez paylaşmaz (oturum bearer token ile taşınır) ama Better Auth yine de isteğin
 * kaynağını doğrular; bu yüzden bu adresler güvenilir origin listesinde olmak zorunda.
 */
export const NATIVE_APP_ORIGINS = ["capacitor://localhost", "ionic://localhost", "https://localhost"] as const;

/** Better Auth'un güvendiği adresler: aynı dağıtıma farklı alan adlarından (özel alan adı, vercel.app, branch) gelen istekler. */
export const TRUSTED_ORIGINS: string[] = [
  ...new Set(
    [
      SITE_URL,
      ...NATIVE_APP_ORIGINS,
      explicitOrigin(process.env.BETTER_AUTH_URL),
      toOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
      toOrigin(process.env.VERCEL_URL),
      toOrigin(process.env.VERCEL_BRANCH_URL),
    ].filter((origin): origin is string => origin !== null),
  ),
];

/** Yalnızca gerçek production dağıtımı indekslenir; preview'lar `noindex` kalır. */
export const IS_PRODUCTION_DEPLOY = process.env.VERCEL_ENV === "production";
