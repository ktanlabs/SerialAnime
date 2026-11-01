import { describe, expect, it } from "vitest";
import { isHttpsUrl, validateVideoSourceInput } from "./video-source";

const valid = {
  episode: 1,
  kind: "file",
  url: "https://cdn.ornek.com/bolum-1.mp4",
  licenseHolder: "Örnek Yapım A.Ş.",
  licenseProof: "Sözleşme #2026-114, 12.10.2026",
};

describe("validateVideoSourceInput", () => {
  it("geçerli kaydı kabul eder ve varsayılanları doldurur", () => {
    const result = validateVideoSourceInput(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.label).toBe("Ana kaynak");
      expect(result.value.subtitles).toEqual([]);
      expect(result.value.introStartSec).toBeNull();
    }
  });

  it("hak sahibi ve belge olmadan reddeder", () => {
    expect(validateVideoSourceInput({ ...valid, licenseHolder: " " })).toEqual({ ok: false, error: "license_holder_required" });
    expect(validateVideoSourceInput({ ...valid, licenseProof: "" })).toEqual({ ok: false, error: "license_proof_required" });
    expect(validateVideoSourceInput({ ...valid, licenseProof: "x" })).toEqual({ ok: false, error: "license_proof_required" });
  });

  it("yalnızca https adreslerini kabul eder", () => {
    expect(isHttpsUrl("http://a.com/v.mp4")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpsUrl("https://user:pw@a.com/v.mp4")).toBe(false);
    expect(validateVideoSourceInput({ ...valid, url: "http://a.com/v.mp4" })).toEqual({ ok: false, error: "invalid_url" });
  });

  it("youtube için 11 karakterlik kimlik ister", () => {
    expect(validateVideoSourceInput({ ...valid, kind: "youtube", url: "dQw4w9WgXcQ" }).ok).toBe(true);
    expect(validateVideoSourceInput({ ...valid, kind: "youtube", url: "https://youtu.be/x" })).toEqual({ ok: false, error: "invalid_url" });
  });

  it("bölüm, tür ve işaretleyicileri denetler", () => {
    expect(validateVideoSourceInput({ ...valid, episode: 0 })).toEqual({ ok: false, error: "invalid_episode" });
    expect(validateVideoSourceInput({ ...valid, kind: "embed" })).toEqual({ ok: false, error: "invalid_kind" });
    expect(validateVideoSourceInput({ ...valid, introStartSec: 90, introEndSec: 30 })).toEqual({ ok: false, error: "invalid_markers" });
    expect(validateVideoSourceInput({ ...valid, introStartSec: 10 })).toEqual({ ok: false, error: "invalid_markers" });
    expect(validateVideoSourceInput({ ...valid, introStartSec: "10", introEndSec: "90" }).ok).toBe(true);
  });

  it("altyazıları yalnızca .vtt https adresiyle kabul eder", () => {
    const track = { language: "tr", label: "Türkçe", url: "https://cdn.ornek.com/tr.vtt" };
    expect(validateVideoSourceInput({ ...valid, subtitles: [track] }).ok).toBe(true);
    expect(validateVideoSourceInput({ ...valid, subtitles: [{ ...track, url: "https://cdn.ornek.com/tr.srt" }] })).toEqual({
      ok: false,
      error: "invalid_subtitles",
    });
    expect(validateVideoSourceInput({ ...valid, subtitles: [{ ...track, language: "Türkçe!" }] })).toEqual({ ok: false, error: "invalid_subtitles" });
  });
});
