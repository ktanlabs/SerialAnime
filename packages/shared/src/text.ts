const TR_MAP: Record<string, string> = {
  ı: "i", İ: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ö: "o", Ö: "o", ç: "c", Ç: "c",
};

/** URL için güvenli, ASCII slug. Türkçe karakterler ve aksanlar sadeleştirilir. */
export function slugify(input: string, maxLength = 60): string {
  const ascii = input
    .replace(/[ıİşŞğĞüÜöÖçÇ]/g, (char) => TR_MAP[char] ?? char)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const slug = ascii
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");

  return slug || "anime";
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

/**
 * AniList açıklamaları `<br>`, `<i>` gibi HTML kalıntıları içerebilir. Arayüzde ham HTML KULLANMAYIZ
 * (XSS); metin düz metne çevrilir ve React tarafından kaçışlanarak basılır.
 */
export function cleanDescription(input: string | null | undefined): string | null {
  if (!input) return null;

  const text = input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/&#(\d+);/g, (_, code: string) => {
      const value = Number(code);
      return value > 0 && value < 0x110000 ? String.fromCodePoint(value) : "";
    })
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return text.length > 0 ? text : null;
}

/** Yalnızca https ve AniList alan adına ait görsel adreslerini kabul eder. */
export function safeAniListImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname !== "anilist.co" && !parsed.hostname.endsWith(".anilist.co")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** YouTube video kimliği iframe adresine gömüleceği için sıkı doğrulanır. */
export function isSafeYouTubeId(id: string | null | undefined): id is string {
  return typeof id === "string" && /^[A-Za-z0-9_-]{6,20}$/.test(id);
}

/** `favori-animeler-12` → 12. Adresin sonundaki tam sayı kimliktir (anime ve liste adresleri için ortak). */
export function parseTrailingId(slug: string): number | null {
  const match = /-(\d{1,9})$/.exec(slug);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** `Favori Animeler`, 12 → `favori-animeler-12`. */
export function buildIdSlug(text: string, id: number): string {
  return `${slugify(text)}-${id}`;
}
