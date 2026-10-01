export const SANCTION_TYPES = ["warn", "mute", "temp_ban", "perma_ban"] as const;
export type SanctionType = (typeof SANCTION_TYPES)[number];

export const SANCTION_LABELS: Record<SanctionType, string> = {
  warn: "Uyarı",
  mute: "Susturma",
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
  banned: boolean;
}

export function enforcementFromSanctions(sanctions: readonly SanctionRecord[], now: Date = new Date()): EnforcementState {
  const active = sanctions.filter((s) => isSanctionActive(s, now));
  return {
    muted: active.some((s) => s.type === "mute"),
    banned: active.some((s) => s.type === "temp_ban" || s.type === "perma_ban"),
  };
}
