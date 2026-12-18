import { afterEach, describe, expect, it, vi } from "vitest";

import { formatTime, orderSourcesByHealth } from "./sources";

describe("formatTime", () => {
  it("dakika:saniye biçiminde yazar", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(59)).toBe("0:59");
    expect(formatTime(60)).toBe("1:00");
    expect(formatTime(3599)).toBe("59:59");
  });

  it("bir saati geçince saat alanını ekler", () => {
    expect(formatTime(3600)).toBe("1:00:00");
    expect(formatTime(3725)).toBe("1:02:05");
    expect(formatTime(36_000)).toBe("10:00:00");
  });

  it("küsuratı aşağı yuvarlar", () => {
    expect(formatTime(90.9)).toBe("1:30");
  });

  it("geçersiz sürelerde 0:00 döner", () => {
    expect(formatTime(-1)).toBe("0:00");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

describe("orderSourcesByHealth", () => {
  const source = (url: string) => ({ url, type: "hls" as const, quality: null, server: null });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hızlı yanıt veren kaynağı başa alır, ölüleri sona atar", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("dead")) return Promise.reject(new Error("ağ hatası"));
        if (url.includes("fast")) return new Promise((resolve) => setTimeout(() => resolve(new Response("", { status: 200 })), 5));
        return new Promise((resolve) => setTimeout(() => resolve(new Response("", { status: 200 })), 25));
      }),
    );

    const ordered = await orderSourcesByHealth([source("slow"), source("dead"), source("fast")]);
    expect(ordered.map((item) => item.url)).toEqual(["fast", "slow", "dead"]);
  });

  it("hatalı yanıtlı sunucuyu ölü sayar, kaynak kaybetmez", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(new Response("", { status: url.includes("broken") ? 403 : 200 })),
      ),
    );

    const input = [source("broken"), source("ok1"), source("ok2")];
    const ordered = await orderSourcesByHealth(input);
    expect(ordered).toHaveLength(input.length);
    expect(new Set(ordered.map((item) => item.url))).toEqual(new Set(input.map((item) => item.url)));
    expect(ordered.at(-1)?.url).toBe("broken");
  });
});
