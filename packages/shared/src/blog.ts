/** Blog yazısı girdisinin doğrulaması ve yardımcıları (saf, testli). */
export const BLOG_TITLE_MIN = 3;
export const BLOG_TITLE_MAX = 120;
export const BLOG_EXCERPT_MAX = 300;
export const BLOG_BODY_MAX = 20_000;

export interface BlogInput {
  title: string;
  excerpt: string;
  body: string;
}

export type BlogError = "invalid_title" | "invalid_excerpt" | "invalid_body";
export type BlogResult = { ok: true; value: BlogInput } | { ok: false; error: BlogError };

export function validateBlogInput(input: Record<string, unknown>): BlogResult {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (title.length < BLOG_TITLE_MIN || title.length > BLOG_TITLE_MAX) return { ok: false, error: "invalid_title" };

  const excerpt = typeof input.excerpt === "string" ? input.excerpt.trim() : "";
  if (excerpt.length > BLOG_EXCERPT_MAX) return { ok: false, error: "invalid_excerpt" };

  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (body.length === 0 || body.length > BLOG_BODY_MAX) return { ok: false, error: "invalid_body" };

  return { ok: true, value: { title, excerpt, body } };
}

/** Dakikada ~200 kelime; en az 1 dakika. */
export function readingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/** Özet boşsa gövdeden ilk ~160 karakter (biçim işaretleri ayıklanmış). */
export function excerptFromBody(body: string, max = 160): string {
  const plain = body
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length <= max ? plain : `${plain.slice(0, max - 1).trimEnd()}…`;
}
