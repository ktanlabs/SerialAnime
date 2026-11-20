import { afterEach, describe, expect, it, vi } from "vitest";

import { safeList } from "./safe-data";

describe("safeList", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gelen listeyi olduğu gibi verir", async () => {
    await expect(safeList(Promise.resolve([1, 2, 3]))).resolves.toEqual([1, 2, 3]);
  });

  it("hata veren sorguda boş liste döner (bölüm boş durumunu gösterir)", async () => {
    await expect(safeList(Promise.reject(new Error("db down")))).resolves.toEqual([]);
  });

  it("askıda kalan sorguda süre sonunda boş liste döner", async () => {
    vi.useFakeTimers();
    const pending = safeList(new Promise<string[]>(() => undefined), 1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).resolves.toEqual([]);
  });
});
