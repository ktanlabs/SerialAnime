import { describe, expect, it } from "vitest";

import { corsHeaders } from "./cors";

/** Salt-okunur uç noktalar: yalnızca tam eşleşen kökene CORS başlığı verilir. */

const ALLOWED = "https://serialanime.example";

describe("corsHeaders", () => {
  it("izinli kökene başlıkları verir", () => {
    expect(corsHeaders(ALLOWED, ALLOWED)).toMatchObject({
      "Access-Control-Allow-Origin": ALLOWED,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
  });

  it("başka kökene hiçbir başlık vermez", () => {
    expect(corsHeaders("https://kotu.example", ALLOWED)).toEqual({});
  });

  it("benzer görünen kökeni kabul etmez (alt alan adı, sonek)", () => {
    expect(corsHeaders(`${ALLOWED}.kotu.example`, ALLOWED)).toEqual({});
    expect(corsHeaders("http://serialanime.example", ALLOWED)).toEqual({});
    expect(corsHeaders("https://serialanime.example:8443", ALLOWED)).toEqual({});
  });

  it("köken yoksa başlık üretmez", () => {
    expect(corsHeaders(null, ALLOWED)).toEqual({});
  });
});
