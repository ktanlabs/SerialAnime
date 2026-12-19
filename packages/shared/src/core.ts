export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

export const DELETED_USER_NAME = "Silinmiş kullanıcı";

export const FEATURES = {
  xpMarket: false,
  cosmetics: false,
} as const;

export interface FeatureFlagMeta {
  label: string;
  description: string;
  default: boolean;
}

export const FEATURE_FLAGS = {
  signups_enabled: {
    label: "Yeni kayıtlar",
    description: "Kapalıysa yeni kullanıcı kaydı alınmaz.",
    default: true,
  },
  posts_enabled: {
    label: "Topluluk gönderileri",
    description: "Kapalıysa yeni gönderi oluşturulamaz.",
    default: true,
  },
  comments_enabled: {
    label: "Yorumlar",
    description: "Kapalıysa yeni yorum yazılamaz.",
    default: true,
  },
  messages_enabled: {
    label: "Özel mesajlar",
    description: "Kapalıysa yeni mesaj gönderilemez.",
    default: true,
  },
  maintenance_mode: {
    label: "Bakım modu",
    description: "Açıkken site genel bakım ekranı gösterir.",
    default: false,
  },
  maintenance_catalog: {
    label: "Katalog ve oynatıcı bakımı",
    description: "Açıkken oynatıcı ve katalog işlemleri duraklatılır.",
    default: true,
  },
  maintenance_player: {
    label: "Oynatıcı bakımı",
    description: "Açıkken video oynatma geçici olarak durdurulur.",
    default: false,
  },
  maintenance_community: {
    label: "Topluluk bakımı",
    description: "Açıkken topluluk alanı geçici olarak durdurulur.",
    default: false,
  },
  maintenance_messages: {
    label: "Mesajlaşma bakımı",
    description: "Açıkken mesajlaşma geçici olarak durdurulur.",
    default: false,
  },
  maintenance_auth: {
    label: "Giriş/kayıt bakımı",
    description: "Açıkken hesap işlemleri geçici olarak durdurulur.",
    default: false,
  },
} as const satisfies Record<string, FeatureFlagMeta>;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export function isFeatureFlagKey(value: unknown): value is FeatureFlagKey {
  return typeof value === "string" && value in FEATURE_FLAGS;
}

export interface MaintenanceScopeMeta {
  id: string;
  flag: FeatureFlagKey;
  title: string;
  description: string;
  label: string;
}

export const MAINTENANCE_SCOPES: readonly MaintenanceScopeMeta[] = [
  {
    id: "player",
    flag: "maintenance_player",
    label: "Oynatıcı",
    title: "Oynatıcı bakımda",
    description: "Video akışları kısa süreli bakım nedeniyle duraklatıldı.",
  },
  {
    id: "community",
    flag: "maintenance_community",
    label: "Topluluk",
    title: "Topluluk bakımda",
    description: "Gönderi ve yorum akışı kısa süreli bakım nedeniyle duraklatıldı.",
  },
  {
    id: "messages",
    flag: "maintenance_messages",
    label: "Mesajlar",
    title: "Mesajlar bakımda",
    description: "Özel mesajlaşma kısa süreli bakım nedeniyle duraklatıldı.",
  },
  {
    id: "auth",
    flag: "maintenance_auth",
    label: "Giriş ve kayıt",
    title: "Hesap işlemleri bakımda",
    description: "Giriş ve kayıt işlemleri kısa süreli bakım nedeniyle duraklatıldı.",
  },
];

export type MaintenanceScope = MaintenanceScopeMeta;

export function maintenanceScopeForPath(pathname: string): MaintenanceScopeMeta | null {
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/giris") || pathname.startsWith("/kayit")) {
    return MAINTENANCE_SCOPES[3] ?? null;
  }
  if (pathname.startsWith("/mesajlar") || pathname.startsWith("/api/conversations")) {
    return MAINTENANCE_SCOPES[2] ?? null;
  }
  if (pathname.startsWith("/topluluk") || pathname.startsWith("/api/posts") || pathname.startsWith("/api/comments")) {
    return MAINTENANCE_SCOPES[1] ?? null;
  }
  if (pathname.includes("/bolum/") || pathname.startsWith("/api/player")) {
    return MAINTENANCE_SCOPES[0] ?? null;
  }
  return null;
}

export function slugify(input: string, maxLen = 80): string {
  const trMap: Record<string, string> = {
    ç: "c", Ç: "c", ğ: "g", Ğ: "g", ı: "i", İ: "i", ö: "o", Ö: "o", ş: "s", Ş: "s", ü: "u", Ü: "u",
  };
  return input
    .split("")
    .map((ch) => trMap[ch] ?? ch)
    .join("")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen) || "anime";
}

export function buildIdSlug(title: string, id: number): string {
  return `${slugify(title)}-${id}`;
}

export function parseTrailingId(slug: string): number | null {
  const match = /-(\d+)$/.exec(slug) ?? /^(\d+)$/.exec(slug);
  if (!match) return null;
  const num = Number.parseInt(match[1] ?? "", 10);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function parseAnimeSlugId(slug: string): number | null {
  return parseTrailingId(slug);
}

export function likePattern(query: string): string {
  const escaped = query.trim().replace(/[%_\\]/g, "\\$&");
  return `%${escaped}%`;
}

export const BROWSE_QUERY_MAX = 80;

export function normalizeSearchQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, BROWSE_QUERY_MAX);
}

export function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeYouTubeId(id: string | null | undefined): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id);
}

export function labelOf<T extends string>(labels: Record<string, string>, key: T | string | null | undefined): string {
  if (!key) return "";
  return labels[key] ?? key;
}

export function localDayKey(date: Date | number | string = new Date(), timeZone = "Europe/Istanbul"): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    const y = parts.find((p) => p.type === "year")?.value ?? "1970";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${day}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatLocalTime(date: Date | number | string, timeZone = "Europe/Istanbul"): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

export function relativeTimeTr(date: Date | number | string, now: Date | number = Date.now()): string {
  const target = date instanceof Date ? date.getTime() : new Date(date).getTime();
  const base = now instanceof Date ? now.getTime() : now;
  const diffSec = Math.round((target - base) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 45) return "az önce";
  const rtf = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86400 * 365)), "year");
}

export function isNewYearSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return (month === 12 && day >= 15) || (month === 1 && day <= 10);
}

export function toB64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i] ?? 0);
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function excerptFromBody(body: string, maxLen = 160): string {
  const clean = body.replace(/[#*_`>\[\]]+/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function validateOptionalText(raw: unknown, maxLen: number): Result<string | null, "too_long" | "invalid"> {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, error: "invalid" };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > maxLen) return { ok: false, error: "too_long" };
  return { ok: true, value: trimmed };
}

export async function pwnedCount(password: string, options?: { signal?: AbortSignal }): Promise<number | null> {
  if (!password || typeof crypto === "undefined" || !crypto.subtle) return null;
  try {
    const hashBuf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
    const hex = Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { signal: options?.signal });
    if (!res.ok) return null;
    const text = await res.text();
    for (const line of text.split(/\r?\n/)) {
      const [s, countStr] = line.split(":");
      if (s?.trim().toUpperCase() === suffix) return Number.parseInt(countStr ?? "0", 10) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}
