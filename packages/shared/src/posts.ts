import { fail, ok, type Result } from "./result";

export const POST_MAX_LENGTH = 500;

export type PostBodyError = "empty" | "too_long";

export const POST_BODY_ERROR_MESSAGES: Record<PostBodyError, string> = {
  empty: "Gönderi boş olamaz.",
  too_long: `Gönderi en fazla ${POST_MAX_LENGTH} karakter olabilir.`,
};

/** Gönderi metnini temizler (satır sonları, kontrol karakterleri) ve uzunluğu kod noktasıyla sınırlar. */
export function validatePostBody(input: string): Result<string, PostBodyError> {
  const cleaned = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") // eslint-disable-line no-control-regex
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();

  if (cleaned.length === 0) return fail("empty");
  if (Array.from(cleaned).length > POST_MAX_LENGTH) return fail("too_long");
  return ok(cleaned);
}

/** "#tür" etiketlerini metinden çıkarır (yinelenenler tek kez, küçük harfe çevrilir). */
export function extractHashtags(text: string): string[] {
  const found = text.matchAll(/(?:^|[^\w#])#([a-zA-Z0-9_ığüşöçİĞÜŞÖÇ]{2,30})(?![\w#])/gu);
  const seen = new Set<string>();
  for (const match of found) {
    const tag = (match[1] ?? "").toLowerCase();
    if (tag) seen.add(tag);
  }
  return [...seen];
}

export type PostKind = "post" | "reply" | "repost";

export interface PostCounts {
  likeCount: number;
  replyCount: number;
  repostCount: number;
}

/** Beğeni/yanıt/yeniden paylaşım sayaçlarını, izleyicinin kendi eyleminin iyimser etkisiyle günceller. */
export function applyOptimisticDelta(
  counts: PostCounts,
  field: keyof PostCounts,
  wasActive: boolean,
  nextActive: boolean,
): PostCounts {
  if (wasActive === nextActive) return counts;
  const delta = nextActive ? 1 : -1;
  return { ...counts, [field]: Math.max(counts[field] + delta, 0) };
}
