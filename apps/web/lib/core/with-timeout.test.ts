import { afterEach, describe, expect, it, vi } from "vitest";

import { withTimeout } from "./with-timeout";

describe("withTimeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("zamanında dönen sonucu olduğu gibi verir", async () => {
    await expect(withTimeout(Promise.resolve("veri"), 100)).resolves.toBe("veri");
  });

  it("süre aşımında null döner", async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise<string>(() => undefined), 500);
    await vi.advanceTimersByTimeAsync(500);
    await expect(pending).resolves.toBeNull();
  });

  it("hata fırlatan sözü null'a çevirir (çağıran tek dalda kalır)", async () => {
    await expect(withTimeout(Promise.reject(new Error("db down")), 100)).resolves.toBeNull();
  });

  it("sonuç zamanında gelirse zamanlayıcıyı temizler", async () => {
    vi.useFakeTimers();
    const clear = vi.spyOn(globalThis, "clearTimeout");
    await withTimeout(Promise.resolve(1), 5_000);
    expect(clear).toHaveBeenCalled();
    clear.mockRestore();
  });

  it("süre aşımından sonra gelen sonucu yok sayar (sayfa boş duruma geçmiş olur)", async () => {
    vi.useFakeTimers();
    let finish: (value: string) => void = () => undefined;
    const late = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const result = withTimeout(late, 300);
    await vi.advanceTimersByTimeAsync(300);
    finish("geç kalan");
    await expect(result).resolves.toBeNull();
  });
});
