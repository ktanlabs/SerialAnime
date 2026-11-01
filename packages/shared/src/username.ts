import { fail, ok, type Result } from "./result";

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

export type UsernameError =
  | "too_short"
  | "too_long"
  | "invalid_chars"
  | "bad_edges"
  | "double_underscore"
  | "no_letter"
  | "reserved";

export const USERNAME_ERROR_MESSAGES: Record<UsernameError, string> = {
  too_short: `Kullanıcı adı en az ${USERNAME_MIN} karakter olmalı.`,
  too_long: `Kullanıcı adı en fazla ${USERNAME_MAX} karakter olabilir.`,
  invalid_chars: "Yalnızca küçük harf (a-z), rakam ve alt çizgi (_) kullanabilirsin.",
  bad_edges: "Kullanıcı adı alt çizgiyle başlayıp bitemez.",
  double_underscore: "Art arda iki alt çizgi kullanılamaz.",
  no_letter: "Kullanıcı adında en az bir harf olmalı.",
  reserved: "Bu kullanıcı adı ayrılmış. Başka bir tane dene.",
};

/** Sistem ve rol adlarıyla karışabilecek, taklide açık adlar. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin", "administrator", "mod", "moderator", "moderatör", "root", "system", "sistem",
  "serialanime", "serial", "ktanime", "staff", "support", "destek", "help", "yardim", "yardım", "official",
  "resmi", "owner", "kurucu", "blog", "editor", "editör", "api", "www", "mail", "null",
  "undefined", "anonymous", "anonim", "giris", "kayit", "ayarlar", "profil", "topluluk",
  "mesajlar", "bildirimler", "market", "gorevler", "davet", "dmca", "gizlilik", "sartlar",
]);

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function validateUsername(input: string): Result<string, UsernameError> {
  const value = normalizeUsername(input);

  if (value.length < USERNAME_MIN) return fail("too_short");
  if (value.length > USERNAME_MAX) return fail("too_long");
  if (!/^[a-z0-9_]+$/.test(value)) return fail("invalid_chars");
  if (value.startsWith("_") || value.endsWith("_")) return fail("bad_edges");
  if (value.includes("__")) return fail("double_underscore");
  if (!/[a-z]/.test(value)) return fail("no_letter");
  if (RESERVED_USERNAMES.has(value)) return fail("reserved");

  return ok(value);
}
