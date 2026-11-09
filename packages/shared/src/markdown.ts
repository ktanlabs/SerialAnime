/**
 * Blog yazıları için küçük, GÜVENLİ bir Markdown alt kümesi (saf, testli). HTML üretmez: bir ağaç (AST) döndürür,
 * arayüz bunu React öğelerine çevirir; `dangerouslySetInnerHTML` kullanılmaz. Desteklenenler: `##`/`###` başlık,
 * `- ` liste, `> ` alıntı, **kalın**, *italik*, [metin](adres). Ham HTML düz metin olarak görünür.
 * Bağlantılar yalnızca `https://` ya da site içi `/yol` olabilir; diğerleri (javascript:, data: …) düz metne düşer.
 */
export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "heading"; level: 2 | 3; inlines: Inline[] }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "quote"; inlines: Inline[] }
  | { type: "list"; items: Inline[][] };

export function isSafeHref(href: string): boolean {
  if (href.length === 0 || href.length > 2048) return false;
  if (href.startsWith("/")) return !href.startsWith("//") && !href.includes("\\");
  try {
    const url = new URL(href);
    return url.protocol === "https:" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

const INLINE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;

export function parseInline(source: string): Inline[] {
  const result: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) result.push({ type: "text", text: source.slice(last, index) });
    if (match[1] !== undefined && match[2] !== undefined) {
      result.push(isSafeHref(match[2]) ? { type: "link", text: match[1], href: match[2] } : { type: "text", text: match[1] });
    } else if (match[3] !== undefined) {
      result.push({ type: "bold", text: match[3] });
    } else if (match[4] !== undefined) {
      result.push({ type: "italic", text: match[4] });
    }
    last = index + match[0].length;
  }
  if (last < source.length) result.push({ type: "text", text: source.slice(last) });
  return result;
}

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let quote: string[] = [];
  let list: Inline[][] = [];

  const flush = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", inlines: parseInline(paragraph.join(" ")) });
    if (quote.length) blocks.push({ type: "quote", inlines: parseInline(quote.join(" ")) });
    if (list.length) blocks.push({ type: "list", items: list });
    paragraph = [];
    quote = [];
    list = [];
  };

  for (const rawLine of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (line === "") {
      flush();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading?.[1] && heading[2]) {
      flush();
      blocks.push({ type: "heading", level: heading[1].length === 2 ? 2 : 3, inlines: parseInline(heading[2]) });
      continue;
    }
    const item = /^[-*]\s+(.+)$/.exec(line);
    if (item?.[1]) {
      if (paragraph.length || quote.length) flush();
      list.push(parseInline(item[1]));
      continue;
    }
    const quoted = /^>\s?(.*)$/.exec(line);
    if (quoted) {
      if (paragraph.length || list.length) flush();
      quote.push(quoted[1] ?? "");
      continue;
    }
    if (list.length || quote.length) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}
