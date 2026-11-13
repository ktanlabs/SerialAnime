import type { FeatureFlagKey } from "./feature-flags";

/**
 * Sayfa bazlı bakım kapsamları: bir bayrak açıldığında yalnızca o kapsamdaki adresler bakım ekranı
 * gösterir. Site geneli bakım `maintenance_mode` bayrağıyla yapılır ve bunu ezer.
 */
export interface MaintenanceScope {
  flag: FeatureFlagKey;
  /** Bakım ekranında gösterilen başlık. */
  title: string;
  /** Bakım ekranında gösterilen açıklama. */
  description: string;
  /** Adres bu öneklerden biriyle başlıyorsa kapsam geçerlidir. */
  prefixes: readonly string[];
}

export const MAINTENANCE_SCOPES: readonly MaintenanceScope[] = [
  {
    flag: "maintenance_catalog",
    title: "Katalog bakımda",
    description: "Anime kataloğunu ve bölüm oynatıcısını güncelliyoruz. Kısa süre içinde tekrar dene.",
    prefixes: ["/anime", "/liste"],
  },
  {
    flag: "maintenance_community",
    title: "Topluluk bakımda",
    description: "Topluluk akışı ve gönderiler üzerinde çalışıyoruz. Bu sırada profil ve listeler açık.",
    prefixes: ["/topluluk", "/gonderi"],
  },
];

/** Adresin denk geldiği bakım kapsamı (yoksa null). */
export function maintenanceScopeForPath(pathname: string): MaintenanceScope | null {
  const path = pathname.split("?")[0] ?? pathname;
  return (
    MAINTENANCE_SCOPES.find((scope) =>
      scope.prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)),
    ) ?? null
  );
}
