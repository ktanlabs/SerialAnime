/**
 * Ürün anahtarları. Kapalı bir sistem kodda ve veritabanında kalır; yalnızca arayüz,
 * rotalar ve API uçları kapanır. Yeniden açmak için buradaki değeri `true` yapmak yeterli.
 */
export const FEATURES = {
  /** XP Market, satın alma ve kuşanma uçları. */
  xpMarket: true,
  /** Profil çerçevesi, efekt, arka plan, isim stili, plaket ve animasyonlu rozetler. */
  cosmetics: true,
} as const;

export type FeatureKey = keyof typeof FEATURES;

export function isFeatureEnabled(feature: FeatureKey): boolean {
  return FEATURES[feature];
}
