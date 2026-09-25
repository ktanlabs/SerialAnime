import { describe, expect, it } from "vitest";
import { INVITE_CODE_LENGTH, isValidInviteCodeFormat, normalizeInviteCode } from "./invites";

describe("davet kodu biçimi", () => {
  it("doğru uzunluk ve alfabeyi kabul eder", () => {
    expect(isValidInviteCodeFormat("a2b3c4d5")).toBe(true);
    expect("a2b3c4d5".length).toBe(INVITE_CODE_LENGTH);
  });

  it("karışabilecek karakterleri (0/o, 1/l/i) reddeder", () => {
    expect(isValidInviteCodeFormat("a0b1c2d3")).toBe(false);
    expect(isValidInviteCodeFormat("ilab2345")).toBe(false);
  });

  it("yanlış uzunluğu ve büyük harfi reddeder", () => {
    expect(isValidInviteCodeFormat("a2b3c4")).toBe(false);
    expect(isValidInviteCodeFormat("A2B3C4D5")).toBe(false);
  });

  it("normalize küçük harfe çevirir ve kırpar", () => {
    expect(normalizeInviteCode("  A2B3C4D5  ")).toBe("a2b3c4d5");
  });
});
