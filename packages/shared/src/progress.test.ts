import { describe, expect, it } from "vitest";
import {
  episodeRanges,
  isEpisodeComplete,
  listEpisodeNumbers,
  nextEpisodeToWatch,
  progressFraction,
  validateProgress,
} from "./progress";

describe("validateProgress", () => {
  it("geçerli değerleri yuvarlayarak kabul eder", () => {
    expect(validateProgress(120.4, 1440.2)).toEqual({ ok: true, value: { positionSec: 120, durationSec: 1440 } });
  });

  it("süreyi aşan konumu süreye kırpar", () => {
    expect(validateProgress(1445, 1440)).toEqual({ ok: true, value: { positionSec: 1440, durationSec: 1440 } });
  });

  it("geçersiz girdileri reddeder", () => {
    expect(validateProgress("10", 100)).toEqual({ ok: false, error: "not_number" });
    expect(validateProgress(Number.NaN, 100)).toEqual({ ok: false, error: "not_number" });
    expect(validateProgress(10, 0)).toEqual({ ok: false, error: "bad_duration" });
    expect(validateProgress(10, 7 * 3600)).toEqual({ ok: false, error: "bad_duration" });
    expect(validateProgress(-1, 100)).toEqual({ ok: false, error: "bad_position" });
  });
});

describe("isEpisodeComplete", () => {
  it("%80 eşiğini uygular", () => {
    expect(isEpisodeComplete({ positionSec: 1152, durationSec: 1440 })).toBe(true);
    expect(isEpisodeComplete({ positionSec: 1151, durationSec: 1440 })).toBe(false);
    expect(progressFraction({ positionSec: 720, durationSec: 1440 })).toBe(0.5);
  });
});

describe("bölüm listesi", () => {
  it("toplam bilinen animede 1…toplam üretir", () => {
    expect(listEpisodeNumbers(3, null)).toEqual([1, 2, 3]);
  });

  it("toplamı bilinmeyen yayındaki animede sıradaki bölümden bir öncesine kadar üretir", () => {
    expect(listEpisodeNumbers(null, 5)).toEqual([1, 2, 3, 4]);
    expect(listEpisodeNumbers(null, 1)).toEqual([]);
    expect(listEpisodeNumbers(null, null)).toEqual([]);
  });

  it("aşırı büyük sayıyı sınırlar", () => {
    expect(listEpisodeNumbers(99999, null).length).toBe(5000);
  });

  it("aralıklara böler", () => {
    const list = listEpisodeNumbers(120, null);
    expect(episodeRanges(list)).toEqual([
      { start: 1, end: 50 },
      { start: 51, end: 100 },
      { start: 101, end: 120 },
    ]);
    expect(episodeRanges([])).toEqual([]);
  });

  it("sıradaki bölümü bulur", () => {
    expect(nextEpisodeToWatch(2, [1, 2, 3, 4])).toBe(3);
    expect(nextEpisodeToWatch(0, [1, 2])).toBe(1);
    expect(nextEpisodeToWatch(4, [1, 2, 3, 4])).toBeNull();
  });
});
