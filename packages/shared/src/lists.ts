import { fail, ok, type Result } from "./result";

export const LIST_NAME_MAX = 60;
export const LIST_DESCRIPTION_MAX = 500;
export const LIST_NOTE_MAX = 300;
export const LISTS_PER_USER_MAX = 100;
export const ITEMS_PER_LIST_MAX = 500;

export const LIST_VISIBILITIES = ["private", "public"] as const;
export type ListVisibility = (typeof LIST_VISIBILITIES)[number];

export const LIST_VISIBILITY_LABELS: Record<ListVisibility, string> = {
  private: "Özel (yalnızca ben)",
  public: "Herkese açık",
};

export function isListVisibility(value: unknown): value is ListVisibility {
  return typeof value === "string" && (LIST_VISIBILITIES as readonly string[]).includes(value);
}

export type ListTextError = "empty" | "too_long";

export const LIST_NAME_ERROR_MESSAGES: Record<ListTextError, string> = {
  empty: "Liste adı boş olamaz.",
  too_long: `Liste adı en fazla ${LIST_NAME_MAX} karakter olabilir.`,
};

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

/** Tek satırlı ad: kontrol karakterleri atılır, boşluklar sadeleştirilir. */
export function validateListName(input: string): Result<string, ListTextError> {
  const cleaned = input.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) return fail("empty");
  if (Array.from(cleaned).length > LIST_NAME_MAX) return fail("too_long");
  return ok(cleaned);
}

/** Çok satırlı açıklama/not. Boş metin geçerlidir (null döner). */
export function validateOptionalText(input: string, max: number): Result<string | null, "too_long"> {
  const cleaned = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") // eslint-disable-line no-control-regex
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length === 0) return ok(null);
  if (Array.from(cleaned).length > max) return fail("too_long");
  return ok(cleaned);
}

export type ReorderError = "not_a_permutation";

/**
 * Sıralama isteğini doğrular: istenen sıra, mevcut öğelerin TAM bir permütasyonu olmalı
 * (eksik, fazla ya da tekrar eden öğe olamaz). Aksi halde eşzamanlı düzenlemede öğe kaybolabilirdi.
 */
export function validateReorder(existingIds: readonly number[], requestedIds: readonly number[]): Result<number[], ReorderError> {
  if (existingIds.length !== requestedIds.length) return fail("not_a_permutation");
  const existing = new Set(existingIds);
  const requested = new Set(requestedIds);
  if (requested.size !== requestedIds.length || existing.size !== existingIds.length) return fail("not_a_permutation");
  for (const id of requested) if (!existing.has(id)) return fail("not_a_permutation");
  return ok([...requestedIds]);
}

/** Bir öğeyi `from` konumundan `to` konumuna taşır (yeni dizi döner; sınır dışı indeksler sıkıştırılır). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (items.length === 0) return [];
  const clamp = (n: number) => Math.min(Math.max(n, 0), items.length - 1);
  const source = clamp(from);
  const target = clamp(to);
  const copy = [...items];
  const [moved] = copy.splice(source, 1);
  copy.splice(target, 0, moved as T);
  return copy;
}
