export const SITE_NAME = "SerialAnime";
export const SITE_DESCRIPTION =
  "Anime günlüğün ve topluluğun: izle, puanla, listele, tartış, arkadaşlarınla paylaş.";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Yalnızca gerçek production dağıtımı indekslenir; preview'lar `noindex` kalır. */
export const IS_PRODUCTION_DEPLOY = process.env.VERCEL_ENV === "production";
