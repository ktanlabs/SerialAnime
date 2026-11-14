import { describe, expect, it } from "vitest";
import { canViewAdultContent, canViewItem, contentFilterFor, type ContentViewer } from "./content-policy";

const adultOptedIn: ContentViewer = { ageBracket: "adult", adultContentEnabled: true };
const adultDefault: ContentViewer = { ageBracket: "adult", adultContentEnabled: false };
const teenForced: ContentViewer = { ageBracket: "teen", adultContentEnabled: true };
const unknownForced: ContentViewer = { ageBracket: "unknown", adultContentEnabled: true };

describe("canViewAdultContent", () => {
  it("yalnızca yetişkin ve bilinçli olarak açmış kullanıcı görür", () => {
    expect(canViewAdultContent(adultOptedIn)).toBe(true);
    expect(canViewAdultContent(adultDefault)).toBe(false);
  });

  it("18 yaş altı ayar açık görünse bile göremez", () => {
    expect(canViewAdultContent(teenForced)).toBe(false);
    expect(canViewAdultContent({ ageBracket: "under13", adultContentEnabled: true })).toBe(false);
  });

  it("anonim ve yaşı bilinmeyen kullanıcı göremez", () => {
    expect(canViewAdultContent(null)).toBe(false);
    expect(canViewAdultContent(unknownForced)).toBe(false);
  });
});

describe("contentFilterFor / canViewItem", () => {
  it("sorgu filtresini üretir", () => {
    expect(contentFilterFor(adultOptedIn)).toEqual({ includeAdult: true, excludeEcchi: false });
    expect(contentFilterFor(teenForced)).toEqual({ includeAdult: false, excludeEcchi: false });
    expect(contentFilterFor(null)).toEqual({ includeAdult: false, excludeEcchi: false });
    expect(contentFilterFor({ ...adultOptedIn, safeMode: true })).toEqual({ includeAdult: true, excludeEcchi: true });
  });

  it("tekil kayıt erişimini denetler", () => {
    expect(canViewItem(null, { isAdult: false })).toBe(true);
    expect(canViewItem(null, { isAdult: true })).toBe(false);
    expect(canViewItem(teenForced, { isAdult: true })).toBe(false);
    expect(canViewItem(adultOptedIn, { isAdult: true })).toBe(true);
  });
});
