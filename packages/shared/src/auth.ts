import type { Result } from "./core";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const PASSWORD_ISSUE_MESSAGES: Record<string, string> = {
  too_short: `Şifre en az ${PASSWORD_MIN} karakter olmalı.`,
  too_long: `Şifre en fazla ${PASSWORD_MAX} karakter olabilir.`,
  common: "Bu şifre çok yaygın. Daha güçlü bir şifre seç.",
  weak: "Harf ve rakam karışık kullanmanı öneririz.",
  whitespace: "Şifre başta veya sonda boşluk içeremez.",
};

export const EMAIL_ERROR_MESSAGES: Record<string, string> = {
  required: "E-posta adresi gerekli.",
  invalid: "Geçerli bir e-posta adresi gir.",
  too_long: "E-posta adresi çok uzun.",
};

export const USERNAME_ERROR_MESSAGES: Record<string, string> = {
  required: "Kullanıcı adı gerekli.",
  too_short: "Kullanıcı adı en az 3 karakter olmalı.",
  too_long: "Kullanıcı adı en fazla 24 karakter olabilir.",
  invalid_chars: "Yalnızca küçük harf, rakam ve alt çizgi kullanılabilir.",
  reserved: "Bu kullanıcı adı ayrılmış.",
};

export const BIRTH_STEP_ERROR_MESSAGES: Record<string, string> = {
  required: "Doğum tarihi gerekli.",
  invalid: "Geçerli bir doğum tarihi gir.",
  future: "Doğum tarihi gelecekte olamaz.",
  too_young: "Platformu kullanmak için en az 13 yaşında olmalısın.",
  too_old: "Lütfen geçerli bir doğum yılı gir.",
};

export function validateEmail(raw: unknown): Result<string, "required" | "invalid" | "too_long"> {
  if (typeof raw !== "string") return { ok: false, error: "required" };
  const value = raw.trim().toLowerCase();
  if (!value) return { ok: false, error: "required" };
  if (value.length > 254) return { ok: false, error: "too_long" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return { ok: false, error: "invalid" };
  return { ok: true, value };
}

const RESERVED_USERNAMES = new Set(["admin", "administrator", "root", "system", "support", "moderasyon", "moderator", "kurucu", "serialanime", "api", "help", "me"]);

export function validateUsername(raw: unknown): Result<string, "required" | "too_short" | "too_long" | "invalid_chars" | "reserved"> {
  if (typeof raw !== "string") return { ok: false, error: "required" };
  const value = raw.trim().toLowerCase();
  if (!value) return { ok: false, error: "required" };
  if (value.length < 3) return { ok: false, error: "too_short" };
  if (value.length > 24) return { ok: false, error: "too_long" };
  if (!/^[a-z0-9_]+$/.test(value)) return { ok: false, error: "invalid_chars" };
  if (RESERVED_USERNAMES.has(value)) return { ok: false, error: "reserved" };
  return { ok: true, value };
}

export type StrengthScore = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: Record<StrengthScore, string> = {
  0: "Çok zayıf",
  1: "Zayıf",
  2: "Orta",
  3: "Güçlü",
  4: "Çok güçlü",
};

export function checkPasswordPolicy(
  password: string,
  _context?: { username?: string; email?: string },
): { ok: true; value: string; issues: string[]; error?: string } | { ok: false; issues: string[]; error: string } {
  const issues: string[] = [];
  if (password.length < PASSWORD_MIN) issues.push("too_short");
  if (password.length > PASSWORD_MAX) issues.push("too_long");
  if (password !== password.trim()) issues.push("whitespace");
  const lower = password.toLowerCase();
  if (["password", "12345678", "qwerty123", "serialanime"].includes(lower)) issues.push("common");
  if (issues.length > 0) return { ok: false, issues, error: issues[0]! };
  return { ok: true, value: password, issues };
}

export function estimatePasswordStrength(
  password: string,
  _context?: { username?: string; email?: string },
): StrengthScore {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^a-zA-Z0-9]/.test(password)) score += 1;
  return Math.min(4, score) as StrengthScore;
}

export function calculateAge(birthDate: string, now: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  let age = now.getUTCFullYear() - year;
  const mDiff = now.getUTCMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < day)) age -= 1;
  return age;
}

export type AgeBracket = "under13" | "teen" | "adult" | "unknown";

export function ageBracketFromBirthDate(birthDate: string, now: Date = new Date()): AgeBracket | null {
  const age = calculateAge(birthDate, now);
  if (age === null) return null;
  if (age < 13) return "under13";
  if (age < 18) return "teen";
  return "adult";
}

export function validateBirthStep(birthDate: unknown, now: Date = new Date()): Result<{ birthDate: string; age: number; bracket: AgeBracket; ageBracket: AgeBracket }, string> {
  if (typeof birthDate !== "string" || !birthDate.trim()) return { ok: false, error: "required" };
  const age = calculateAge(birthDate, now);
  if (age === null) return { ok: false, error: "invalid" };
  if (age < 0) return { ok: false, error: "future" };
  if (age < 13) return { ok: false, error: "too_young" };
  if (age > 120) return { ok: false, error: "too_old" };
  const bracket: AgeBracket = age < 18 ? "teen" : "adult";
  return { ok: true, value: { birthDate: birthDate.trim(), age, bracket, ageBracket: bracket } };
}

export function ageLabel(input: number | { isAdult?: boolean | null; malRatingCode?: string | null } | null): string {
  if (input === null) return "Belirsiz";
  if (typeof input === "object") {
    if (input.isAdult) return "18+";
    const code = input.malRatingCode?.toLowerCase();
    if (code === "rx" || code === "r+") return "18+";
    if (code === "r") return "17+";
    if (code === "pg_13" || code === "pg-13") return "13+";
    if (code === "pg" || code === "g") return "Genel";
    return "13+";
  }
  if (input >= 18) return "18+";
  if (input >= 13) return "13+";
  return "13 altı";
}

export const ACCOUNT_DELETION_GRACE_DAYS = 14;
export const ACCOUNT_DELETION_GRACE_MS = ACCOUNT_DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000;

export function deletionDeadline(requestedAt: Date | string | number): Date {
  const base = requestedAt instanceof Date ? requestedAt.getTime() : new Date(requestedAt).getTime();
  return new Date(base + ACCOUNT_DELETION_GRACE_MS);
}

export function deletionRemaining(requestedAt: Date | string | number | null, now: Date = new Date()): { days: number; hours: number; expired: boolean; scheduledAt: Date | null } {
  if (!requestedAt) return { days: 0, hours: 0, expired: true, scheduledAt: null };
  const deadline = deletionDeadline(requestedAt);
  const diff = deadline.getTime() - now.getTime();
  if (diff <= 0) return { days: 0, hours: 0, expired: true, scheduledAt: deadline };
  const hoursTotal = Math.ceil(diff / (60 * 60 * 1000));
  return { days: Math.floor(hoursTotal / 24), hours: hoursTotal % 24, expired: false, scheduledAt: deadline };
}

export const PERMISSIONS = [
  "analytics.view",
  "reports.review",
  "content.remove",
  "community.moderate",
  "users.warn",
  "users.mute",
  "users.ban",
  "users.manage",
  "roles.manage",
  "blog.publish",
  "catalog.edit",
  "releases.publish",
  "flags.edit",
  "settings.manage",
  "xp.configure",
  "dmca.review",
  "bugs.review",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export interface PermissionItemMeta {
  id: Permission;
  label: string;
  description: string;
}

export const PERMISSION_GROUPS = [
  {
    id: "analytics",
    label: "Analitik",
    description: "Platform istatistikleri ve raporlar.",
    permissions: [{ id: "analytics.view", label: "İstatistikleri görüntüle", description: "Özet ve analiz ekranlarını görür." }],
  },
  {
    id: "moderation",
    label: "Moderasyon",
    description: "İçerik, rapor, DMCA ve hata bildirimi işlemleri.",
    permissions: [
      { id: "reports.review", label: "Raporları incele", description: "Kullanıcı raporlarını görüntüler ve sonuçlandırır." },
      { id: "content.remove", label: "İçerik kaldır", description: "Gönderi ve yorumları kaldırabilir." },
      { id: "community.moderate", label: "Topluluğu yönet", description: "Topluluk akışını ve yorumları yönetir." },
      { id: "dmca.review", label: "DMCA taleplerini incele", description: "Telif kaldırma taleplerini işler." },
      { id: "bugs.review", label: "Hata bildirimlerini incele", description: "Gelen hata kayıtlarını günceller." },
    ],
  },
  {
    id: "users",
    label: "Kullanıcılar",
    description: "Yaptırım, hesap ve rol yönetimi.",
    permissions: [
      { id: "users.warn", label: "Uyarı ver", description: "Kullanıcılara uyarı yaptırımı uygular." },
      { id: "users.mute", label: "Sustur", description: "Kullanıcıları geçici susturur." },
      { id: "users.ban", label: "Yasakla", description: "Kullanıcıları geçici veya kalıcı yasaklar." },
      { id: "users.manage", label: "Hesapları yönet", description: "Kullanıcı hesap ayarlarını yönetir." },
      { id: "roles.manage", label: "Rolleri yönet", description: "Rol ve izin atamalarını düzenler." },
    ],
  },
  {
    id: "content",
    label: "İçerik",
    description: "Katalog, blog ve sürüm yayınlama.",
    permissions: [
      { id: "blog.publish", label: "Blog yayınla", description: "Blog yazıları oluşturur ve yayınlar." },
      { id: "catalog.edit", label: "Kataloğu düzenle", description: "Anime künyelerini ve kaynakları düzenler." },
      { id: "releases.publish", label: "Sürüm yayınla", description: "Uygulama sürüm notları yayınlar." },
    ],
  },
  {
    id: "system",
    label: "Sistem",
    description: "Bayraklar, ayarlar ve ekonomi.",
    permissions: [
      { id: "flags.edit", label: "Özellik bayraklarını düzenle", description: "Özellik ve bakım anahtarlarını değiştirir." },
      { id: "settings.manage", label: "Ayarları yönet", description: "Genel site ayarlarını günceller." },
      { id: "xp.configure", label: "XP ve ekonomiyi yapılandır", description: "XP ve market kurallarını düzenler." },
    ],
  },
] as const;

export const MODERATION_ENTRY_PERMISSIONS: readonly Permission[] = [...PERMISSIONS];

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

export function hasPermission(perms: Iterable<Permission>, required: Permission): boolean {
  if (perms instanceof Set) return perms.has(required);
  for (const p of perms) if (p === required) return true;
  return false;
}

export function hasAnyPermission(perms: Iterable<Permission>, required: readonly Permission[]): boolean {
  const set = perms instanceof Set ? perms : new Set(perms);
  return required.some((p) => set.has(p));
}

export interface SystemRoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: readonly Permission[];
}

export const SYSTEM_ROLES: readonly SystemRoleDefinition[] = [
  {
    id: "kurucu",
    name: "Kurucu",
    description: "Platformun tüm yetkilerine sahiptir.",
    permissions: [...PERMISSIONS],
  },
  {
    id: "moderator",
    name: "Moderatör",
    description: "Rapor, DMCA, içerik ve yaptırım işlemlerini yönetir.",
    permissions: ["reports.review", "content.remove", "community.moderate", "users.warn", "users.mute", "users.ban", "dmca.review", "bugs.review", "analytics.view"],
  },
  {
    id: "editor",
    name: "Editör",
    description: "Katalog ve topluluk içeriğini düzenler.",
    permissions: ["catalog.edit", "community.moderate", "analytics.view"],
  },
  {
    id: "blog_yazari",
    name: "Blog Yazarı",
    description: "Blog yazıları yayınlar.",
    permissions: ["blog.publish", "analytics.view"],
  },
];

export const SANCTION_TYPES = ["warn", "mute", "chat_ban", "temp_ban", "perma_ban"] as const;
export type SanctionType = (typeof SANCTION_TYPES)[number];

export const SANCTION_LABELS: Record<SanctionType, string> = {
  warn: "Uyarı",
  mute: "Susturma",
  chat_ban: "Sohbet Yasağı",
  temp_ban: "Geçici Yasaklama",
  perma_ban: "Kalıcı Yasaklama",
};

export const SANCTION_APPEAL_STATUSES = ["pending", "approved", "accepted", "rejected"] as const;
export type SanctionAppealStatus = (typeof SANCTION_APPEAL_STATUSES)[number];

export const SANCTION_APPEAL_LABELS: Record<SanctionAppealStatus, string> = {
  pending: "İnceleniyor",
  approved: "Kabul edildi",
  accepted: "Kabul edildi",
  rejected: "Reddedildi",
};

export const APPEAL_MESSAGE_MIN = 10;
export const APPEAL_MESSAGE_MAX = 1000;

export function isSanctionType(value: unknown): value is SanctionType {
  return typeof value === "string" && (SANCTION_TYPES as readonly string[]).includes(value);
}

export function isSanctionAppealStatus(value: unknown): value is SanctionAppealStatus {
  return typeof value === "string" && (SANCTION_APPEAL_STATUSES as readonly string[]).includes(value);
}

export interface SanctionRecord {
  id?: number;
  type: SanctionType | string;
  reason?: string | null;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export function isSanctionActive(sanction: SanctionRecord, now: Date = new Date()): boolean {
  if (sanction.revokedAt) return false;
  if (!sanction.expiresAt) return true;
  const exp = new Date(sanction.expiresAt).getTime();
  return exp > now.getTime();
}

export function isAppealableSanction(sanction: SanctionRecord | string, now: Date = new Date()): boolean {
  if (typeof sanction === "string") {
    return sanction === "temp_ban" || sanction === "perma_ban" || sanction === "mute" || sanction === "chat_ban";
  }
  return (sanction.type === "temp_ban" || sanction.type === "perma_ban" || sanction.type === "mute" || sanction.type === "chat_ban") && isSanctionActive(sanction, now);
}

export interface EnforcementState {
  banned: boolean;
  muted: boolean;
  chatBanned: boolean;
  banUntil: string | null;
  muteUntil: string | null;
  banReason: string | null;
  muteReason: string | null;
}

export function enforcementFromSanctions(sanctions: SanctionRecord[], now: Date = new Date()): EnforcementState {
  const state: EnforcementState = {
    banned: false,
    muted: false,
    chatBanned: false,
    banUntil: null,
    muteUntil: null,
    banReason: null,
    muteReason: null,
  };
  for (const s of sanctions) {
    if (!isSanctionActive(s, now)) continue;
    const until = s.expiresAt ? new Date(s.expiresAt).toISOString() : null;
    if (s.type === "ban" || s.type === "temp_ban" || s.type === "perma_ban") {
      state.banned = true;
      if (!state.banUntil || until === null || (state.banUntil && until > state.banUntil)) {
        state.banUntil = until;
        state.banReason = s.reason ?? null;
      }
    } else if (s.type === "mute") {
      state.muted = true;
      if (!state.muteUntil || until === null || (state.muteUntil && until > state.muteUntil)) {
        state.muteUntil = until;
        state.muteReason = s.reason ?? null;
      }
    } else if (s.type === "chat_ban") {
      state.chatBanned = true;
    }
  }
  return state;
}

export function appealMessageError(raw: unknown): string | null {
  if (typeof raw !== "string") return "İtiraz mesajı gerekli.";
  const len = raw.trim().length;
  if (len < APPEAL_MESSAGE_MIN) return `İtiraz mesajı en az ${APPEAL_MESSAGE_MIN} karakter olmalı.`;
  if (len > APPEAL_MESSAGE_MAX) return `İtiraz mesajı en fazla ${APPEAL_MESSAGE_MAX} karakter olabilir.`;
  return null;
}

export const PAIRING_CODE_LENGTH = 6;

export type DeviceKind = "desktop" | "mobile" | "tablet" | "unknown";

export function normalizePairingCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, PAIRING_CODE_LENGTH);
}

export function parsePairingTarget(raw: string, _expectedOrigin?: string): { code: string; secret: string | null; device?: DeviceKind } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed, "https://serialanime.local");
    const codeParam = url.searchParams.get("code") ?? url.searchParams.get("kod") ?? trimmed;
    const code = normalizePairingCode(codeParam);
    if (code.length !== PAIRING_CODE_LENGTH) return null;
    const secret = url.searchParams.get("secret") ?? url.searchParams.get("s") ?? null;
    const d = url.searchParams.get("device");
    return {
      code,
      secret,
      device: d === "mobile" || d === "tablet" || d === "desktop" ? d : "unknown",
    };
  } catch {
    const code = normalizePairingCode(trimmed);
    return code.length === PAIRING_CODE_LENGTH ? { code, secret: null } : null;
  }
}

export interface ParsedUserAgent {
  device: DeviceKind;
  browser: string;
  os: string;
  label: string;
}

export function describeUserAgent(ua: string | null | undefined): ParsedUserAgent {
  if (!ua) return { device: "desktop", browser: "Tarayıcı", os: "Bilinmeyen", label: "Bilinmeyen cihaz" };
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Tarayıcı";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPad/.test(ua)
      ? "iPadOS"
      : /iPhone|iPod/.test(ua)
        ? "iOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "Cihaz";
  const device: DeviceKind = /iPad|Tablet/i.test(ua)
    ? "tablet"
    : /Mobile|Android|iPhone|iPod/i.test(ua)
      ? "mobile"
      : /SmartTV|Tizen|WebOS|AppleTV|Roku/i.test(ua)
        ? "unknown"
        : "desktop";
  return { device, browser, os, label: `${browser} · ${os}` };
}
