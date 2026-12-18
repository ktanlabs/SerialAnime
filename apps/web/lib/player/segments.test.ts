import test from "node:test";
import assert from "node:assert/strict";
import {
  computeDockedPlayerRect,
  getActiveSegment,
  getActiveVerifiedSong,
  parseEpisodeRange,
  parseJikanThemeEntry,
  pickAnimeThemeForEpisode,
  pickJikanThemeForEpisode,
  type VerifiedSong,
} from "./segments";

test("parseEpisodeRange handles exact, bounded, open-ended, and list formats", () => {
  assert.equal(parseEpisodeRange("1-19", 1), true);
  assert.equal(parseEpisodeRange("1-19", 19), true);
  assert.equal(parseEpisodeRange("1-19", 20), false);
  assert.equal(parseEpisodeRange("1, 3, 5-8", 3), true);
  assert.equal(parseEpisodeRange("1, 3, 5-8", 7), true);
  assert.equal(parseEpisodeRange("1, 3, 5-8", 4), false);
  assert.equal(parseEpisodeRange("12-", 12), true);
  assert.equal(parseEpisodeRange("12-", 42), true);
  assert.equal(parseEpisodeRange("12-", 11), false);
  assert.equal(parseEpisodeRange("eps 20–37", 25), true);
  assert.equal(parseEpisodeRange("12", 12), true);
  assert.equal(parseEpisodeRange("", 1), false);
  assert.equal(parseEpisodeRange(null, 1), false);
});

test("parseJikanThemeEntry splits title, artist, and episode range cleanly", () => {
  assert.deepEqual(parseJikanThemeEntry('#1: "Gurenge" by LiSA (eps 1-26)'), {
    title: "Gurenge",
    artist: "LiSA",
    episodesText: "1-26",
  });
  assert.deepEqual(parseJikanThemeEntry("the WORLD by Nightmare (eps 1-19)"), {
    title: "the WORLD",
    artist: "Nightmare",
    episodesText: "1-19",
  });
  assert.deepEqual(parseJikanThemeEntry("Unravel"), {
    title: "Unravel",
    artist: null,
    episodesText: null,
  });
  assert.equal(parseJikanThemeEntry(""), null);
});

test("pickAnimeThemeForEpisode matches exact episode range and refuses to guess", () => {
  const themes = [
    {
      type: "OP",
      sequence: 1,
      animethemeentries: [{ episodes: "1-19" }],
      song: { title: "the WORLD", artists: [{ name: "Nightmare" }], albums: [{ name: "the WORLD Ruler" }] },
    },
    {
      type: "OP",
      sequence: 2,
      animethemeentries: [{ episodes: "20-37" }],
      song: { title: "What's up, people?!", artists: [{ name: "MAXIMUM THE HORMONE" }], albums: [] },
    },
    {
      type: "ED",
      sequence: 1,
      animethemeentries: [{ episodes: "1-19" }],
      song: { title: "Alumina", artists: [{ name: "Nightmare" }], albums: [] },
    },
  ];

  assert.deepEqual(pickAnimeThemeForEpisode(themes, "OP", 1), {
    title: "the WORLD",
    artist: "Nightmare",
    album: "the WORLD Ruler",
    source: "animethemes",
    verified: true,
  });
  assert.equal(pickAnimeThemeForEpisode(themes, "OP", 25)?.title, "What's up, people?!");
  assert.equal(pickAnimeThemeForEpisode(themes, "OP", 99), null);
  assert.equal(pickAnimeThemeForEpisode(themes, "ED", 10)?.title, "Alumina");

  // Multiple themes without episode ranges must return null rather than guessing.
  const ambiguous = [
    { type: "OP", animethemeentries: [{ episodes: "" }], song: { title: "Song A" } },
    { type: "OP", animethemeentries: [{ episodes: "" }], song: { title: "Song B" } },
  ];
  assert.equal(pickAnimeThemeForEpisode(ambiguous, "OP", 1), null);
});

test("pickJikanThemeForEpisode matches explicit range and handles single-theme anime", () => {
  const list = [
    '#1: "Gurenge" by LiSA (eps 1-26)',
    '#2: "Akeboshi" by LiSA (eps 27-33)',
  ];
  assert.equal(pickJikanThemeForEpisode(list, 1)?.artist, "LiSA");
  assert.equal(pickJikanThemeForEpisode(list, 30)?.title, "Akeboshi");
  assert.equal(pickJikanThemeForEpisode(list, 40), null);
  assert.equal(pickJikanThemeForEpisode(['"Idol" by YOASOBI'], 1)?.title, "Idol");
});

test("getActiveSegment activates inside range, darkens gradually toward end, and disappears at end", () => {
  const intro = { start: 10, end: 100 };
  const outro = { start: 1200, end: 1290 };

  assert.equal(getActiveSegment(intro, outro, 9.9), null);
  const early = getActiveSegment(intro, outro, 20);
  assert.equal(early?.kind, "intro");
  assert.equal(early?.label, "Intro’yu Atla");
  assert.equal(early?.fadeDarkness, 0);

  const approaching = getActiveSegment(intro, outro, 96);
  assert.ok(approaching && approaching.fadeDarkness > 0 && approaching.fadeDarkness < 1);

  const nearEnd = getActiveSegment(intro, outro, 99.5);
  assert.ok(nearEnd && approaching && nearEnd.fadeDarkness > approaching.fadeDarkness);

  assert.equal(getActiveSegment(intro, outro, 100), null);

  const ed = getActiveSegment(intro, outro, 1210);
  assert.equal(ed?.kind, "outro");
  assert.equal(ed?.label, "Outro’yu Atla");
});

test("getActiveVerifiedSong only returns verified song during matching segment", () => {
  const op: VerifiedSong = { title: "Kick Back", artist: "Kenshi Yonezu", album: null, source: "animethemes", verified: true };
  assert.equal(getActiveVerifiedSong(null, op, null), null);
  assert.equal(getActiveVerifiedSong("outro", op, null), null);
  assert.deepEqual(getActiveVerifiedSong("intro", op, null), op);
});

test("computeDockedPlayerRect clamps below header on scroll and disables sticky on short landscape", () => {
  const topView = computeDockedPlayerRect({
    slotRect: { top: 88, left: 20, width: 1000, height: 562 },
    headerBottom: 72,
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  assert.equal(topView.stuck, false);
  assert.equal(topView.top, 88);

  const scrolled = computeDockedPlayerRect({
    slotRect: { top: -200, left: 20, width: 1000, height: 562 },
    headerBottom: 72,
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  assert.equal(scrolled.stuck, true);
  assert.equal(scrolled.top, 80);

  const landscape = computeDockedPlayerRect({
    slotRect: { top: -120, left: 0, width: 844, height: 475 },
    headerBottom: 64,
    viewportWidth: 844,
    viewportHeight: 390,
  });
  assert.equal(landscape.stuck, false);
  assert.equal(landscape.top, -120);
});
