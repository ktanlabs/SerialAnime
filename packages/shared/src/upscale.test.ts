import { describe, expect, it } from "vitest";
import {
  UPSCALE_PROFILES,
  UPSCALE_PROFILE_HINTS,
  UPSCALE_PROFILE_LABELS,
  UPSCALE_PROFILE_SETTINGS,
  isUpscaleProfile,
} from "./upscale";

describe("UPSCALE_PROFILE_SETTINGS", () => {
  it("her profilin etiketi, ipucu ve ayarı var", () => {
    for (const profile of UPSCALE_PROFILES) {
      expect(UPSCALE_PROFILE_LABELS[profile].length).toBeGreaterThan(0);
      expect(UPSCALE_PROFILE_HINTS[profile].length).toBeGreaterThan(0);
      expect(UPSCALE_PROFILE_SETTINGS[profile]).toBeDefined();
    }
  });

  it("kapalı profil motoru kapatır ve sıfır ayar taşır", () => {
    expect(UPSCALE_PROFILE_SETTINGS.off).toEqual({ enabled: false, sharp: 0, blend: 0 });
  });

  it("açık profiller 0–1 aralığında değer kullanır", () => {
    for (const profile of UPSCALE_PROFILES) {
      const settings = UPSCALE_PROFILE_SETTINGS[profile];
      expect(settings.sharp).toBeGreaterThanOrEqual(0);
      expect(settings.sharp).toBeLessThanOrEqual(1);
      expect(settings.blend).toBeGreaterThanOrEqual(0);
      expect(settings.blend).toBeLessThanOrEqual(1);
      if (profile !== "off") expect(settings.enabled).toBe(true);
    }
  });

  it("animeden sinemaya keskinlik azalır, harman artar", () => {
    expect(UPSCALE_PROFILE_SETTINGS.anime.sharp).toBeGreaterThan(
      UPSCALE_PROFILE_SETTINGS.cinema.sharp,
    );
    expect(UPSCALE_PROFILE_SETTINGS.anime.blend).toBeLessThan(
      UPSCALE_PROFILE_SETTINGS.cinema.blend,
    );
    expect(UPSCALE_PROFILE_SETTINGS.balanced.sharp).toBeLessThanOrEqual(
      UPSCALE_PROFILE_SETTINGS.anime.sharp,
    );
  });
});

describe("isUpscaleProfile", () => {
  it("bilinen profilleri kabul eder", () => {
    for (const profile of UPSCALE_PROFILES) expect(isUpscaleProfile(profile)).toBe(true);
  });

  it("bilinmeyen değerleri reddeder", () => {
    expect(isUpscaleProfile("sharp")).toBe(false);
    expect(isUpscaleProfile("")).toBe(false);
    expect(isUpscaleProfile(null)).toBe(false);
    expect(isUpscaleProfile(3)).toBe(false);
  });
});
