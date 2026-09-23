import { describe, expect, it } from "vitest";
import { LIST_NAME_MAX, moveItem, validateListName, validateOptionalText, validateReorder } from "./lists";
import { buildIdSlug, parseTrailingId } from "./text";

describe("validateListName", () => {
  it("boşlukları sadeleştirir ve kırpar", () => {
    expect(validateListName("  Favori   Animeler \n ")).toEqual({ ok: true, value: "Favori Animeler" });
  });

  it("boş ve çok uzun adı reddeder", () => {
    expect(validateListName(" \t ")).toEqual({ ok: false, error: "empty" });
    expect(validateListName("a".repeat(LIST_NAME_MAX + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validateListName("a".repeat(LIST_NAME_MAX)).ok).toBe(true);
  });

  it("kontrol karakterlerini boşluğa çevirir", () => {
    expect(validateListName("a\u0000b")).toEqual({ ok: true, value: "a b" });
  });
});

describe("validateOptionalText", () => {
  it("boş metinde null döner", () => {
    expect(validateOptionalText("   ", 10)).toEqual({ ok: true, value: null });
  });

  it("sınırı aşan metni reddeder", () => {
    expect(validateOptionalText("a".repeat(11), 10)).toEqual({ ok: false, error: "too_long" });
    expect(validateOptionalText("a".repeat(10), 10)).toEqual({ ok: true, value: "a".repeat(10) });
  });
});

describe("validateReorder", () => {
  it("tam permütasyonu kabul eder", () => {
    expect(validateReorder([1, 2, 3], [3, 1, 2])).toEqual({ ok: true, value: [3, 1, 2] });
  });

  it("eksik, fazla, tekrarlı ve yabancı öğeyi reddeder", () => {
    expect(validateReorder([1, 2, 3], [1, 2]).ok).toBe(false);
    expect(validateReorder([1, 2, 3], [1, 2, 3, 4]).ok).toBe(false);
    expect(validateReorder([1, 2, 3], [1, 1, 2]).ok).toBe(false);
    expect(validateReorder([1, 2, 3], [1, 2, 9]).ok).toBe(false);
  });

  it("boş listeyi kabul eder", () => {
    expect(validateReorder([], [])).toEqual({ ok: true, value: [] });
  });
});

describe("moveItem", () => {
  it("öğeyi taşır ve girdiyi değiştirmez", () => {
    const input = ["a", "b", "c", "d"];
    expect(moveItem(input, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(input, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(input).toEqual(["a", "b", "c", "d"]);
  });

  it("sınır dışı indeksleri sıkıştırır, boş listede boş döner", () => {
    expect(moveItem(["a", "b"], 0, 99)).toEqual(["b", "a"]);
    expect(moveItem([], 0, 1)).toEqual([]);
  });
});

describe("parseTrailingId / buildIdSlug", () => {
  it("adres ve kimlik arasında gidip gelir", () => {
    const slug = buildIdSlug("Şeker Kız Listesi", 42);
    expect(slug).toBe("seker-kiz-listesi-42");
    expect(parseTrailingId(slug)).toBe(42);
  });

  it("geçersiz adresleri reddeder", () => {
    expect(parseTrailingId("liste")).toBeNull();
    expect(parseTrailingId("liste-0")).toBeNull();
  });
});
