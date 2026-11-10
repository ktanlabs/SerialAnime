/**
 * Yasal metinlerde geçen kimlik/iletişim bilgileri TEK yerde. Yayına almadan önce `address` alanını (varsa) doldur:
 * boş bırakılırsa metinlerde adres satırı gösterilmez ve "talep üzerine yazılı olarak bildirilir" ifadesi kullanılır.
 */
export const LEGAL_ENTITY = {
  siteName: "SerialAnime",
  siteUrl: "https://serialanime.us.ci",
  controllerName: "Eren Keten",
  email: "ktanlabs@gmail.com",
  address: "",
} as const;

/** Metinlerde değişiklik yaptığında bu tarihi güncelle. */
export const LEGAL_LAST_UPDATED = "7 Kasım 2026";
export const LEGAL_MIN_AGE = 13;

export const LEGAL_LINKS = [
  { href: "/gizlilik", label: "Gizlilik Politikası ve KVKK Aydınlatma Metni", short: "Gizlilik" },
  { href: "/sartlar", label: "Kullanım Şartları", short: "Kullanım Şartları" },
  { href: "/topluluk-kurallari", label: "Topluluk Kuralları", short: "Topluluk Kuralları" },
  { href: "/cerezler", label: "Çerez Politikası", short: "Çerezler" },
  { href: "/dmca", label: "Telif Hakkı ve İçerik Kaldırma Politikası", short: "Telif (DMCA)" },
] as const;
