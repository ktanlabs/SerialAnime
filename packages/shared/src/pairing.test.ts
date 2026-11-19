import { describe, expect, it } from "vitest";
import { normalizePairingCode, parsePairingTarget } from "./pairing";

const ORIGIN = "https://serialanime.com";
const SECRET = "a".repeat(32);

describe("parsePairingTarget", () => {
  it("aynı origin'deki eşleştirme adresini kabul eder", () => {
    expect(parsePairingTarget(`${ORIGIN}/esle/${SECRET}`, ORIGIN)).toEqual({
      secret: SECRET,
      url: `${ORIGIN}/esle/${SECRET}`,
    });
    expect(parsePairingTarget(`/esle/${SECRET}`, ORIGIN)?.secret).toBe(SECRET);
    expect(parsePairingTarget(`  ${ORIGIN}/esle/${SECRET}/  `, ORIGIN)?.secret).toBe(SECRET);
  });

  it("başka origin'leri reddeder", () => {
    expect(parsePairingTarget(`https://kotu.example/esle/${SECRET}`, ORIGIN)).toBeNull();
    expect(parsePairingTarget(`http://serialanime.com/esle/${SECRET}`, ORIGIN)).toBeNull();
    expect(parsePairingTarget(`javascript:alert(1)`, ORIGIN)).toBeNull();
  });

  it("farklı yolları, kimlik bilgisini ve kısa anahtarı reddeder", () => {
    expect(parsePairingTarget(`${ORIGIN}/esle/${SECRET}/ek`, ORIGIN)).toBeNull();
    expect(parsePairingTarget(`${ORIGIN}/profil`, ORIGIN)).toBeNull();
    expect(parsePairingTarget(`${ORIGIN}/esle/kisa`, ORIGIN)).toBeNull();
    expect(parsePairingTarget(`https://kullanici:sifre@serialanime.com/esle/${SECRET}`, ORIGIN)).toBeNull();
  });

  it("boş ve aşırı uzun girdiyi reddeder", () => {
    expect(parsePairingTarget("   ", ORIGIN)).toBeNull();
    expect(parsePairingTarget(`/esle/${"a".repeat(600)}`, ORIGIN)).toBeNull();
  });
});

describe("normalizePairingCode", () => {
  it("boşlukları atar ve tam 6 rakamı kabul eder", () => {
    expect(normalizePairingCode(" 123 456 ")).toBe("123456");
  });

  it("eksik, fazla ve rakam dışı kodu reddeder", () => {
    expect(normalizePairingCode("12345")).toBeNull();
    expect(normalizePairingCode("1234567")).toBeNull();
    expect(normalizePairingCode("12345a")).toBeNull();
  });
});
