/**
 * Acil durumda dışarıdan kapatılabilen özellikler ("kill switch"). Satır yoksa varsayılan değer geçerlidir.
 * Yönetim: Moderasyon Paneli → Özellik bayrakları (`flags.edit` izni).
 */
export const FEATURE_FLAGS = {
  maintenance_mode: {
    label: "Bakım modu",
    description: "Açıkken ziyaretçiler bakım ekranı görür (ekrandaki mesaj aktif duyurudan gelir); yönetim izni olanlar siteyi normal kullanır.",
    default: false,
  },
  maintenance_catalog: {
    label: "Katalog bakımı",
    description: "Açıkken yalnızca katalog ve bölüm sayfaları bakım ekranı gösterir.",
    default: false,
  },
  maintenance_community: {
    label: "Topluluk bakımı",
    description: "Açıkken yalnızca topluluk ve gönderi sayfaları bakım ekranı gösterir.",
    default: false,
  },
  signups_enabled: { label: "Yeni kayıtlar", description: "Kapalıyken yeni hesap açılamaz (mevcut kullanıcılar etkilenmez).", default: true },
  comments_enabled: { label: "Yorum yazma", description: "Kapalıyken yeni yorum gönderilemez (okuma açık kalır).", default: true },
  messages_enabled: { label: "Mesajlaşma", description: "Kapalıyken yeni mesaj gönderilemez ve yeni konuşma başlatılamaz (okuma açık kalır).", default: true },
  posts_enabled: { label: "Topluluk gönderileri", description: "Kapalıyken yeni gönderi/yeniden paylaşım yapılamaz (okuma açık kalır).", default: true },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export function isFeatureFlagKey(value: unknown): value is FeatureFlagKey {
  return typeof value === "string" && Object.hasOwn(FEATURE_FLAGS, value);
}
