import { fail, ok, type Result } from "./result";

/** SerialAnime'ye kayıt için asgari yaş. */
export const MIN_SIGNUP_AGE = 13;
/** 18+ içeriğe erişim yaşı. */
export const ADULT_AGE = 18;

export type AgeBracket = "under13" | "teen" | "adult";

export type BirthDateError = "format" | "invalid" | "future" | "too_old";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const EARLIEST_YEAR = 1900;

export const BIRTH_DATE_ERROR_MESSAGES: Record<BirthDateError, string> = {
  format: "Doğum tarihini gün, ay ve yıl olarak gir.",
  invalid: "Bu tarih geçerli değil.",
  future: "Doğum tarihi bugünden sonra olamaz.",
  too_old: "Lütfen geçerli bir doğum yılı gir.",
};

function utcDateOnly(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/**
 * "YYYY-AA-GG" biçimindeki doğum tarihini doğrular (gerçek bir takvim günü mü, gelecekte mi?).
 * Tüm hesaplar UTC üzerinden yapılır; saat dilimi farkı en fazla bir günlük sapma yaratır.
 */
export function parseBirthDate(input: string, now: Date = new Date()): Result<string, BirthDateError> {
  const match = DATE_RE.exec(input.trim());
  if (!match) return fail("format");

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return fail("invalid");
  }

  if (year < EARLIEST_YEAR) return fail("too_old");
  if (timestamp > utcDateOnly(now)) return fail("future");

  return ok(`${match[1]}-${match[2]}-${match[3]}`);
}

/** Tam yıl olarak yaş. `birthDate` daha önce `parseBirthDate` ile doğrulanmış olmalı. */
export function calculateAge(birthDate: string, now: Date = new Date()): number {
  const [y, m, d] = birthDate.split("-").map(Number) as [number, number, number];
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) age -= 1;
  return age;
}

export function getAgeBracket(age: number): AgeBracket {
  if (age < MIN_SIGNUP_AGE) return "under13";
  if (age < ADULT_AGE) return "teen";
  return "adult";
}

export function ageBracketFromBirthDate(birthDate: string, now: Date = new Date()): AgeBracket {
  return getAgeBracket(calculateAge(birthDate, now));
}
