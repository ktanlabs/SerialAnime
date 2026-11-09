import { describe, expect, it } from "vitest";
import { excerptFromBody, readingMinutes, validateBlogInput } from "./blog";
import { isSafeHref, parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("başlık, paragraf, liste ve alıntıyı ayırır", () => {
    const blocks = parseMarkdown("## Başlık\n\nİlk **kalın** ve *italik* metin.\nDevamı.\n\n- bir\n- iki\n\n> alıntı");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "quote"]);
    const list = blocks[2];
    expect(list?.type === "list" && list.items.length).toBe(2);
  });

  it("güvensiz bağlantıları düz metne düşürür, ham HTML'i metin bırakır", () => {
    const [block] = parseMarkdown("[tıkla](javascript:alert(1)) <script>x</script>");
    expect(block?.type).toBe("paragraph");
    const kinds = block?.type === "paragraph" ? block.inlines.map((i) => i.type) : [];
    expect(kinds).not.toContain("link");
    const safe = parseMarkdown("[site](https://ornek.com/yol) [iç](/anime)");
    const links = safe[0]?.type === "paragraph" ? safe[0].inlines.filter((i) => i.type === "link") : [];
    expect(links).toHaveLength(2);
  });

  it("isSafeHref yalnızca https ve site içi yola izin verir", () => {
    expect(isSafeHref("https://a.com")).toBe(true);
    expect(isSafeHref("/blog/x")).toBe(true);
    expect(isSafeHref("//evil.com")).toBe(false);
    expect(isSafeHref("http://a.com")).toBe(false);
    expect(isSafeHref("data:text/html,x")).toBe(false);
  });
});

describe("validateBlogInput", () => {
  it("geçerli girdiyi kabul eder, sınırları denetler", () => {
    expect(validateBlogInput({ title: "Merhaba", excerpt: "", body: "İçerik" }).ok).toBe(true);
    expect(validateBlogInput({ title: "ab", body: "x" })).toEqual({ ok: false, error: "invalid_title" });
    expect(validateBlogInput({ title: "Başlık", body: "  " })).toEqual({ ok: false, error: "invalid_body" });
    expect(validateBlogInput({ title: "Başlık", excerpt: "x".repeat(301), body: "x" })).toEqual({ ok: false, error: "invalid_excerpt" });
  });

  it("okuma süresi ve özet üretir", () => {
    expect(readingMinutes("kelime ".repeat(450))).toBe(3);
    expect(readingMinutes("")).toBe(1);
    expect(excerptFromBody("## Başlık\n\n**Kalın** [bağ](https://a.com) metin")).toBe("Başlık Kalın bağ metin");
  });
});
