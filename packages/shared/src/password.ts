import { fail, ok, type Result } from "./result";

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type PasswordIssue = "too_short" | "too_long" | "too_common" | "contains_identity" | "repetitive";

export const PASSWORD_ISSUE_MESSAGES: Record<PasswordIssue, string> = {
  too_short: `Şifre en az ${PASSWORD_MIN} karakter olmalı.`,
  too_long: `Şifre en fazla ${PASSWORD_MAX} karakter olabilir.`,
  too_common: "Bu şifre çok yaygın. Daha özgün bir şifre seç.",
  contains_identity: "Şifre kullanıcı adını veya e-postanı içermemeli.",
  repetitive: "Şifre tek karakterin ya da kısa bir kalıbın tekrarı olmamalı.",
};

/** Kısa, bilinçli olarak küçük bir liste. Asıl koruma HIBP sızıntı kontrolüdür. */
const COMMON_BASES: ReadonlySet<string> = new Set([
  "password", "passw0rd", "sifre", "sifre123", "parola", "qwerty", "qwertyuiop", "asdfgh",
  "asdfghjkl", "zxcvbnm", "iloveyou", "letmein", "welcome", "admin", "administrator",
  "monkey", "dragon", "football", "baseball", "master", "login", "abc123", "trustno1",
  "naruto", "narutouzumaki", "onepiece", "goku", "sasuke", "anime", "animelover", "otaku",
  "serialanime", "galatasaray", "fenerbahce", "besiktas", "trabzonspor", "istanbul", "ankara",
  "123456789", "1234567890", "12345678", "1q2w3e4r", "1qaz2wsx",
]);

function baseOf(password: string): string {
  return password.toLowerCase().replace(/[\d\W_]+$/u, "").replace(/^[\d\W_]+/u, "");
}

function isRepetitive(password: string): boolean {
  if (new Set(password).size <= 2) return true;
  // "abcabcabc" gibi kısa kalıp tekrarı
  for (let size = 1; size <= 4; size += 1) {
    if (password.length >= size * 3 && password.length % size === 0) {
      const chunk = password.slice(0, size);
      if (chunk.repeat(password.length / size) === password) return true;
    }
  }
  return false;
}

export interface PasswordIdentity {
  username?: string;
  email?: string;
}

function identityTokens(identity: PasswordIdentity): string[] {
  const tokens: string[] = [];
  if (identity.username) tokens.push(identity.username.toLowerCase());
  if (identity.email) tokens.push((identity.email.split("@")[0] ?? "").toLowerCase());
  return tokens.filter((token) => token.length >= 4);
}

export function checkPasswordPolicy(
  password: string,
  identity: PasswordIdentity = {},
): Result<string, PasswordIssue> {
  if (password.length < PASSWORD_MIN) return fail("too_short");
  if (password.length > PASSWORD_MAX) return fail("too_long");

  const lower = password.toLowerCase();
  if (COMMON_BASES.has(lower) || COMMON_BASES.has(baseOf(password))) return fail("too_common");
  if (isRepetitive(password)) return fail("repetitive");
  if (identityTokens(identity).some((token) => lower.includes(token))) return fail("contains_identity");

  return ok(password);
}

export type StrengthScore = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: Record<StrengthScore, string> = {
  0: "Çok zayıf",
  1: "Zayıf",
  2: "Orta",
  3: "Güçlü",
  4: "Çok güçlü",
};

const SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiopasdfghjklzxcvbnm"];

function hasSequence(lower: string): boolean {
  for (const seq of SEQUENCES) {
    for (let i = 0; i + 4 <= seq.length; i += 1) {
      const part = seq.slice(i, i + 4);
      if (lower.includes(part) || lower.includes([...part].reverse().join(""))) return true;
    }
  }
  return false;
}

/**
 * Hızlı, bağımlılıksız güç tahmini (geri bildirim göstergesi içindir; güvenlik kapısı DEĞİLDİR).
 * Kapı: `checkPasswordPolicy` + sunucudaki HIBP kontrolü. İleride zxcvbn-ts ile değiştirilebilir.
 */
export function estimatePasswordStrength(password: string, identity: PasswordIdentity = {}): StrengthScore {
  if (password.length === 0) return 0;
  if (checkPasswordPolicy(password, identity).ok === false && password.length >= PASSWORD_MIN) return 0;

  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 33;
  if (pool === 0) return 0;

  const unique = new Set(password).size;
  const effectiveLength = unique + (password.length - unique) * 0.3;
  let bits = Math.log2(pool) * effectiveLength;
  if (hasSequence(password.toLowerCase())) bits *= 0.6;

  if (bits < 28) return 0;
  if (bits < 40) return 1;
  if (bits < 60) return 2;
  if (bits < 80) return 3;
  return 4;
}
