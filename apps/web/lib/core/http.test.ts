import { describe, expect, it } from "vitest";

import { parsePositiveInt, readJsonObject } from "./http";

/** API uçlarının ortak giriş doğrulaması: her uç bu iki yardımcıya güveniyor. */

function jsonRequest(body: string): Request {
  return new Request("https://serialanime.example/api/x", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("parsePositiveInt", () => {
  it("sayı ve sayı dizesini kabul eder", () => {
    expect(parsePositiveInt(12)).toBe(12);
    expect(parsePositiveInt("12")).toBe(12);
    expect(parsePositiveInt(" 7 ")).toBe(7);
    expect(parsePositiveInt(1)).toBe(1);
  });

  it("sıfır, negatif, küsurat ve metni reddeder", () => {
    expect(parsePositiveInt(0)).toBeNull();
    expect(parsePositiveInt(-3)).toBeNull();
    expect(parsePositiveInt(1.5)).toBeNull();
    expect(parsePositiveInt("abc")).toBeNull();
    expect(parsePositiveInt("1.5")).toBeNull();
    expect(parsePositiveInt("")).toBeNull();
    expect(parsePositiveInt(null)).toBeNull();
    expect(parsePositiveInt(undefined)).toBeNull();
    expect(parsePositiveInt({})).toBeNull();
    expect(parsePositiveInt([1])).toBeNull();
  });

  it("üst sınırı uygular", () => {
    expect(parsePositiveInt(5000, 5000)).toBe(5000);
    expect(parsePositiveInt(5001, 5000)).toBeNull();
    expect(parsePositiveInt("999999999999")).toBeNull();
  });
});

describe("readJsonObject", () => {
  it("nesne gövdeyi olduğu gibi döner", async () => {
    await expect(readJsonObject(jsonRequest(JSON.stringify({ a: 1, b: "x" })))).resolves.toEqual({ a: 1, b: "x" });
  });

  it("dizi, ilkel değer ve bozuk JSON'da null döner", async () => {
    await expect(readJsonObject(jsonRequest("[1,2]"))).resolves.toBeNull();
    await expect(readJsonObject(jsonRequest("null"))).resolves.toBeNull();
    await expect(readJsonObject(jsonRequest("\"metin\""))).resolves.toBeNull();
    await expect(readJsonObject(jsonRequest("{bozuk"))).resolves.toBeNull();
  });
});
