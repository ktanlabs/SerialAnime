/**
 * Acil durumda dışarıdan kapatılabilen özellikler ("kill switch"). Satır yoksa varsayılan değer geçerlidir.
 * Yönetim: Moderasyon Paneli → Özellik bayrakları (`flags.edit` izni).
 */
export const FEATURE_FLAGS = {
  signups_enabled: { label: "Yeni kayıtlar", description: "Kapalıyken yeni hesap açılamaz (mevcut kullanıcılar etkilenmez).", default: true },
  comments_enabled: { label: "Yorum yazma", description: "Kapalıyken yeni yorum gönderilemez (okuma açık kalır).", default: true },
  messages_enabled: { label: "Mesajlaşma", description: "Kapalıyken yeni mesaj gönderilemez ve yeni konuşma başlatılamaz (okuma açık kalır).", default: true },
  posts_enabled: { label: "Topluluk gönderileri", description: "Kapalıyken yeni gönderi/yeniden paylaşım yapılamaz (okuma açık kalır).", default: true },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export function isFeatureFlagKey(value: unknown): value is FeatureFlagKey {
  return typeof value === "string" && Object.hasOwn(FEATURE_FLAGS, value);
}
