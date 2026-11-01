import { ageBracketFromBirthDate, parseBirthDate, type AgeBracket, type BirthDateError } from "./age";
import { fail, ok, type Result } from "./result";

export type EmailError = "empty" | "invalid" | "too_long";

export const EMAIL_ERROR_MESSAGES: Record<EmailError, string> = {
  empty: "E-posta adresini gir.",
  invalid: "Geçerli bir e-posta adresi gir.",
  too_long: "E-posta adresi çok uzun.",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(input: string): Result<string, EmailError> {
  const value = input.trim().toLowerCase();
  if (value.length === 0) return fail("empty");
  if (value.length > 254) return fail("too_long");
  if (!EMAIL_RE.test(value)) return fail("invalid");
  return ok(value);
}

export type BirthStepError = BirthDateError | "under_min_age";

export const BIRTH_STEP_ERROR_MESSAGES: Record<BirthStepError, string> = {
  format: "Doğum tarihini gün, ay ve yıl olarak gir.",
  invalid: "Bu tarih geçerli değil.",
  future: "Doğum tarihi bugünden sonra olamaz.",
  too_old: "Lütfen geçerli bir doğum yılı gir.",
  under_min_age: "SerialAnime'yi 13 yaşından küçükler kullanamaz.",
};

export interface BirthStepValue {
  birthDate: string;
  ageBracket: Exclude<AgeBracket, "under13">;
}

/** Kayıt sihirbazının doğum tarihi adımı: geçerlilik + 13 yaş sınırı. */
export function validateBirthStep(input: string, now: Date = new Date()): Result<BirthStepValue, BirthStepError> {
  const parsed = parseBirthDate(input, now);
  if (!parsed.ok) return parsed;

  const bracket = ageBracketFromBirthDate(parsed.value, now);
  if (bracket === "under13") return fail("under_min_age");

  return ok({ birthDate: parsed.value, ageBracket: bracket });
}
