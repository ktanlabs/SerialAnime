import { fail, ok, type Result } from "./result";

export const DMCA_STATUSES = ["pending", "accepted", "rejected", "counter_noticed"] as const;
export type DmcaStatus = (typeof DMCA_STATUSES)[number];

export function isDmcaStatus(value: unknown): value is DmcaStatus {
  return typeof value === "string" && (DMCA_STATUSES as readonly string[]).includes(value);
}

/** Veritabanındaki serbest metni bilinen bir duruma indirger; tanınmayan değer "pending" sayılır. */
export function toDmcaStatus(value: string): DmcaStatus {
  return isDmcaStatus(value) ? value : "pending";
}

export const DMCA_TEXT_MAX = 4000;
export const DMCA_SHORT_MAX = 300;

export interface DmcaFormInput {
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  goodFaithStatement: boolean;
  accuracyStatement: boolean;
  signature: string;
}

export type DmcaFieldError =
  | "complainant_name_required"
  | "complainant_email_invalid"
  | "copyrighted_work_required"
  | "copyrighted_work_too_long"
  | "infringing_location_required"
  | "infringing_location_too_long"
  | "good_faith_required"
  | "accuracy_required"
  | "signature_required";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * DMCA 17 U.S.C. § 512(c)(3) bildiriminin YASAL OLARAK GEREKLİ asgari unsurlarını doğrular:
 * imzalayanın kimliği/iletişimi, eserin tanımı, ihlal iddia edilen yerin tanımı, iyi niyet beyanı,
 * doğruluk/yeminli beyan. Bu doğrulama bir hukuki görüş değildir — yalnızca formun eksiksiz
 * doldurulduğunu kontrol eder; talebin hukuki geçerliliğine dair karar vermez.
 */
export function validateDmcaForm(input: DmcaFormInput): Result<DmcaFormInput, DmcaFieldError> {
  const name = input.complainantName.trim();
  if (name.length === 0) return fail("complainant_name_required");

  const email = input.complainantEmail.trim();
  if (!EMAIL_RE.test(email)) return fail("complainant_email_invalid");

  const work = input.copyrightedWork.trim();
  if (work.length === 0) return fail("copyrighted_work_required");
  if (Array.from(work).length > DMCA_TEXT_MAX) return fail("copyrighted_work_too_long");

  const location = input.infringingLocation.trim();
  if (location.length === 0) return fail("infringing_location_required");
  if (Array.from(location).length > DMCA_TEXT_MAX) return fail("infringing_location_too_long");

  if (!input.goodFaithStatement) return fail("good_faith_required");
  if (!input.accuracyStatement) return fail("accuracy_required");

  const signature = input.signature.trim();
  if (signature.length === 0) return fail("signature_required");

  return ok({ ...input, complainantName: name, complainantEmail: email, copyrightedWork: work, infringingLocation: location, signature });
}

export const DMCA_FIELD_ERROR_MESSAGES: Record<DmcaFieldError, string> = {
  complainant_name_required: "Adını ve soyadını yaz.",
  complainant_email_invalid: "Geçerli bir e-posta adresi gir.",
  copyrighted_work_required: "Telif hakkı korumalı eseri tanımla.",
  copyrighted_work_too_long: `Bu alan en fazla ${DMCA_TEXT_MAX} karakter olabilir.`,
  infringing_location_required: "İhlal edildiğini düşündüğün içeriğin bulunduğu yeri (bağlantı) belirt.",
  infringing_location_too_long: `Bu alan en fazla ${DMCA_TEXT_MAX} karakter olabilir.`,
  good_faith_required: "İyi niyet beyanını onaylamalısın.",
  accuracy_required: "Doğruluk beyanını onaylamalısın.",
  signature_required: "Elektronik imza (adını yazman) gerekli.",
};
