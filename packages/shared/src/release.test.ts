import { describe, expect, it } from "vitest";
import {
  RELEASE_NOTES_MAX_ITEMS,
  RELEASE_NOTE_MAX_LENGTH,
  UPDATE_TIME_TOLERANCE_MS,
  bumpVersion,
  formatReleaseLabel,
  isReleaseChannel,
  nextReleaseVersion,
  parseSemVer,
  shouldPromptRelease,
  shouldPromptUpdate,
  validateReleaseNotes,
  type UpdateCheckInput,
} from "./release";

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

describe("nextReleaseVersion / formatReleaseLabel", () => {
  it("hiç yayın yokken 0.0.0 tabanından artırır", () => {
    expect(nextReleaseVersion(null, "minor")).toBe("0.1.0");
    expect(nextReleaseVersion(null, "major")).toBe("1.0.0");
    expect(nextReleaseVersion(null, "patch")).toBe("0.0.1");
  });

  it("son yayından artırır", () => {
    expect(nextReleaseVersion("1.2.3", "patch")).toBe("1.2.4");
  });

  it("kararlı sürümde kanal eki koymaz, diğerlerinde koyar", () => {
    expect(formatReleaseLabel("1.3.0", "stable")).toBe("1.3.0");
    expect(formatReleaseLabel("1.3.0", "beta")).toBe("1.3.0-beta");
    expect(formatReleaseLabel("0.1.0", "alpha")).toBe("0.1.0-alpha");
  });
});

describe("validateReleaseNotes", () => {
  it("kırpar, boşları atar, iç boşlukları sadeleştirir", () => {
    expect(validateReleaseNotes(["  Yeni   tema ", "", "   ", "Hata düzeltmeleri"])).toEqual({
      ok: true,
      value: ["Yeni tema", "Hata düzeltmeleri"],
    });
  });

  it("boş listeyi kabul eder", () => {
    expect(validateReleaseNotes([])).toEqual({ ok: true, value: [] });
  });

  it("çok fazla ve çok uzun notu reddeder", () => {
    expect(
      validateReleaseNotes(
        Array.from({ length: RELEASE_NOTES_MAX_ITEMS + 1 }, (_, i) => `not ${i}`),
      ),
    ).toEqual({
      ok: false,
      error: "too_many",
    });
    expect(validateReleaseNotes(["a".repeat(RELEASE_NOTE_MAX_LENGTH + 1)])).toEqual({
      ok: false,
      error: "too_long",
    });
    expect(validateReleaseNotes(["a".repeat(RELEASE_NOTE_MAX_LENGTH)]).ok).toBe(true);
  });
});

describe("shouldPromptUpdate", () => {
  const base: UpdateCheckInput = {
    clientBuildId: "old",
    clientBuildTime: "2026-09-20T10:00:00Z",
    announcedBuildId: "new",
    announcedBuildTime: "2026-09-21T10:00:00Z",
  };

  it("istemci duyurulan derlemeden kesin olarak eskiyse ekranı gösterir", () => {
    expect(shouldPromptUpdate(base)).toBe(true);
  });

  it("aynı derlemede göstermez (güncelleme sonrası döngü olmaz)", () => {
    expect(
      shouldPromptUpdate({
        ...base,
        clientBuildId: "new",
        clientBuildTime: "2026-09-21T10:00:00Z",
      }),
    ).toBe(false);
  });

  it("istemci duyurulandan YENİYSE göstermez (dağıtılmış ama henüz yayınlanmamış derleme)", () => {
    expect(shouldPromptUpdate({ ...base, clientBuildTime: "2026-09-22T10:00:00Z" })).toBe(false);
  });

  it("tolerans içindeki zaman sapmasını yok sayar", () => {
    const skewed = new Date(
      Date.parse("2026-09-21T10:00:00Z") - UPDATE_TIME_TOLERANCE_MS + 1000,
    ).toISOString();
    expect(shouldPromptUpdate({ ...base, clientBuildTime: skewed })).toBe(false);
  });

  it("duyuru yoksa göstermez", () => {
    expect(shouldPromptUpdate({ ...base, announcedBuildId: null, announcedBuildTime: null })).toBe(
      false,
    );
  });

  it("dev derlemesinde göstermez", () => {
    expect(shouldPromptUpdate({ ...base, clientBuildId: "dev" })).toBe(false);
  });

  it("eksik ya da bozuk zamanda sessizce göstermez", () => {
    expect(shouldPromptUpdate({ ...base, clientBuildTime: null })).toBe(false);
    expect(shouldPromptUpdate({ ...base, clientBuildTime: "bozuk" })).toBe(false);
    expect(shouldPromptUpdate({ ...base, announcedBuildTime: "bozuk" })).toBe(false);
  });
});

describe("shouldPromptRelease", () => {
  it("yeni bir yayın kimliği ekranı açar", () => {
    expect(shouldPromptRelease({ releaseId: 5, acknowledgedReleaseId: 4 })).toBe(true);
    expect(shouldPromptRelease({ releaseId: 5, acknowledgedReleaseId: null })).toBe(true);
  });

  it("görülmüş yayın için ekran açmaz (döngü yok)", () => {
    expect(shouldPromptRelease({ releaseId: 5, acknowledgedReleaseId: 5 })).toBe(false);
  });

  it("yayın yoksa ekran açmaz", () => {
    expect(shouldPromptRelease({ releaseId: null, acknowledgedReleaseId: null })).toBe(false);
  });
});
