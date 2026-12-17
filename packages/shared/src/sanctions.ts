export const SANCTION_TYPES = ["warn", "mute", "chat_ban", "temp_ban", "perma_ban"] as const;
export type SanctionType = (typeof SANCTION_TYPES)[number];

export const SANCTION_LABELS: Record<SanctionType, string> = {
  warn: "Uyarı",
  mute: "Susturma",
  chat_ban: "Sohbet banı",
  temp_ban: "Geçici yasaklama",
  perma_ban: "Kalıcı yasaklama",
};

export function isSanctionType(value: unknown): value is SanctionType {
  return typeof value === "string" && (SANCTION_TYPES as readonly string[]).includes(value);
}

export interface SanctionRecord {
  type: SanctionType;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

/** Bir yaptırımın ŞU AN yürürlükte olup olmadığı: kaldırılmamış, süresi varsa dolmamış olmalı. */
export function isSanctionActive(sanction: SanctionRecord, now: Date = new Date()): boolean {
  if (sanction.revokedAt !== null) return false;
  if (sanction.expiresAt === null) return true;
  return new Date(sanction.expiresAt).getTime() > now.getTime();
}

/**
 * Bir kullanıcının aktif yaptırımlarından, içerik üretimini (gönderi/yorum) ve girişi nasıl
 * etkilediğini çıkarır. Uyarı hiçbir şeyi engellemez, yalnızca kayda geçer.
 */
export interface EnforcementState {
  muted: boolean;
  /** Sohbet banı: mesaj, yorum ve topluluk paylaşımını kısıtlar; profili/işleyişi engellemez. */
  chatBanned: boolean;
  banned: boolean;
}

export function enforcementFromSanctions(sanctions: readonly SanctionRecord[], now: Date = new Date()): EnforcementState {
  const active = sanctions.filter((s) => isSanctionActive(s, now));
  const muted = active.some((s) => s.type === "mute");
  return {
    muted,
    chatBanned: muted || active.some((s) => s.type === "chat_ban"),
    banned: active.some((s) => s.type === "temp_ban" || s.type === "perma_ban"),
  };
}

/** Sohbeti (mesaj, yorum, topluluk paylaşımı) kısıtlayan aktif yaptırım var mı? */
export function isChatSanction(type: SanctionType): boolean {
  return type === "mute" || type === "chat_ban";
}

/** Ban itirazı durumları. `null` itiraz yapılmadığı anlamına gelir. */
export const SANCTION_APPEAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type SanctionAppealStatus = (typeof SANCTION_APPEAL_STATUSES)[number];

export const SANCTION_APPEAL_LABELS: Record<SanctionAppealStatus, string> = {
  pending: "İncelemede",
  approved: "Kabul edildi",
  rejected: "Reddedildi",
};

export function isSanctionAppealStatus(value: unknown): value is SanctionAppealStatus {
  return typeof value === "string" && (SANCTION_APPEAL_STATUSES as readonly string[]).includes(value);
}

/** İtiraz yazısı sınırları. */
export const APPEAL_MESSAGE_MIN = 10;
export const APPEAL_MESSAGE_MAX = 1000;

/** İtiraz metni geçerli mi? Geçerliyse null, değilse hata kodu döner. */
export function appealMessageError(message: unknown): "invalid_message" | null {
  if (typeof message !== "string") return "invalid_message";
  const length = message.trim().length;
  return length < APPEAL_MESSAGE_MIN || length > APPEAL_MESSAGE_MAX ? "invalid_message" : null;
}

/** Yalnızca hesap erişimini kapatan yaptırımlara itiraz edilebilir. */
export function isAppealableSanction(type: SanctionType): boolean {
  return type === "temp_ban" || type === "perma_ban";
}
