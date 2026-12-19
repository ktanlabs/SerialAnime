import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clampSlideIndex,
  dedupeById,
  formatHeroMeta,
  formatScoreOutOfTen,
  nextSlideIndex,
  stripHtmlSynopsis,
} from "./discover";

describe("stripHtmlSynopsis", () => {
  it("strips HTML tags and collapses whitespace", () => {
    assert.equal(stripHtmlSynopsis("<p>Merhaba <b>dünya</b>!<br/>Yeni   satır.</p>"), "Merhaba dünya! Yeni satır.");
  });

  it("returns empty string for null or empty values", () => {
    assert.equal(stripHtmlSynopsis(null), "");
    assert.equal(stripHtmlSynopsis(undefined), "");
    assert.equal(stripHtmlSynopsis("   "), "");
  });

  it("truncates long text cleanly at word boundaries", () => {
    assert.equal(stripHtmlSynopsis("alpha beta gamma delta epsilon", 20), "alpha beta gamma…");
  });
});

describe("formatScoreOutOfTen", () => {
  it("converts 100-point scores to Turkish decimal format", () => {
    assert.equal(formatScoreOutOfTen(87), "8,7");
    assert.equal(formatScoreOutOfTen(100), "10,0");
  });

  it("keeps 10-point scores and ignores invalid values", () => {
    assert.equal(formatScoreOutOfTen(9.2), "9,2");
    assert.equal(formatScoreOutOfTen(0), null);
    assert.equal(formatScoreOutOfTen(null), null);
    assert.equal(formatScoreOutOfTen(Number.NaN), null);
  });
});

describe("formatHeroMeta", () => {
  it("formats year, label, and episode count in order", () => {
    assert.deepEqual(
      formatHeroMeta({ year: 2025, formatLabel: "TV", episodes: 12 }),
      ["2025", "TV", "12 bölüm"],
    );
  });

  it("omits missing or zero values", () => {
    assert.deepEqual(formatHeroMeta({ year: 0, formatLabel: "", episodes: null }), []);
  });
});

describe("slide index helpers", () => {
  it("wraps negative and overflowing indices safely", () => {
    assert.equal(clampSlideIndex(-1, 5), 4);
    assert.equal(clampSlideIndex(6, 5), 1);
    assert.equal(clampSlideIndex(3, 0), 0);
  });

  it("advances and rewinds slides cleanly", () => {
    assert.equal(nextSlideIndex(4, 1, 5), 0);
    assert.equal(nextSlideIndex(0, -1, 5), 4);
  });
});

describe("dedupeById", () => {
  it("preserves first occurrence order and removes duplicate ids", () => {
    const out = dedupeById([
      { id: 1, name: "a" },
      { id: 2, name: "b" },
      { id: 1, name: "c" },
      { id: 3, name: "d" },
    ]);
    assert.deepEqual(out, [
      { id: 1, name: "a" },
      { id: 2, name: "b" },
      { id: 3, name: "d" },
    ]);
  });
});
