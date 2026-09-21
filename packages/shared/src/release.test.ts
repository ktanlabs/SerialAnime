import { describe, expect, it } from "vitest";
import { bumpVersion, isReleaseChannel, parseSemVer } from "./release";

describe("bumpVersion", () => {
  it("patch artırır", () => {
    expect(bumpVersion("1.2.3", "patch")).toBe("1.2.4");
  });

  it("minor artırır ve patch'i sıfırlar", () => {
    expect(bumpVersion("1.2.3", "minor")).toBe("1.3.0");
  });

  it("major artırır ve diğerlerini sıfırlar", () => {
    expect(bumpVersion("1.2.3", "major")).toBe("2.0.0");
  });

  it("geçersiz sürümde hata verir", () => {
    expect(() => bumpVersion("1.2", "patch")).toThrow();
    expect(() => parseSemVer("v1.2.3")).toThrow();
  });
});

describe("isReleaseChannel", () => {
  it("bilinen kanalları kabul eder", () => {
    expect(isReleaseChannel("alpha")).toBe(true);
    expect(isReleaseChannel("beta")).toBe(true);
    expect(isReleaseChannel("stable")).toBe(true);
  });

  it("bilinmeyen değerleri reddeder", () => {
    expect(isReleaseChannel("nightly")).toBe(false);
    expect(isReleaseChannel(undefined)).toBe(false);
  });
});
