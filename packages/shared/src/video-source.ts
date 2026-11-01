/**
 * Video kaynağı girdisinin doğrulaması (saf, testli). Bir kaynak YALNIZCA hak sahibi ve hakkı belgeleyen kayıt
 * ile eklenebilir: ikisi de boş olamaz. Bu kural veritabanına yazmadan önce burada, oynatmadan önce de
 * `apps/web/lib/player/registry.ts` içinde ayrıca uygulanır. "Lisanslı değil" durumu ayrı bir kayıt değildir:
 * kaynak kaydının YOKLUĞUDUR (bölüm sayfası "henüz yok" gösterir).
 */
export const VIDEO_SOURCE_KINDS = ["file", "hls", "youtube"] as const;
export type VideoSourceKind = (typeof VIDEO_SOURCE_KINDS)[number];

export interface SubtitleInput {
  language: string;
  label: string;
  url: string;
}

export interface VideoSourceInput {
  episode: number;
  kind: VideoSourceKind;
  /** file/hls: https adresi; youtube: 11 karakterlik video kimliği. */
  url: string;
  label: string;
  licenseHolder: string;
  licenseProof: string;
  subtitles: SubtitleInput[];
  introStartSec: number | null;
  introEndSec: number | null;
  outroStartSec: number | null;
}

export type VideoSourceError =
  | "invalid_episode"
  | "invalid_kind"
  | "invalid_url"
  | "invalid_label"
  | "license_holder_required"
  | "license_proof_required"
  | "invalid_subtitles"
  | "invalid_markers";

export type VideoSourceResult = { ok: true; value: VideoSourceInput } | { ok: false; error: VideoSourceError };

const MAX_EPISODE = 5000;
const MAX_URL = 2048;
const MAX_SECONDS = 36_000;
const MAX_SUBTITLES = 12;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const LANGUAGE_TAG = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export function isHttpsUrl(value: string): boolean {
  if (value.length === 0 || value.length > MAX_URL) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function seconds(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > MAX_SECONDS) return undefined;
  return n;
}

export function validateVideoSourceInput(body: Record<string, unknown>): VideoSourceResult {
  const episode = typeof body.episode === "string" && body.episode.trim() !== "" ? Number(body.episode) : body.episode;
  if (typeof episode !== "number" || !Number.isInteger(episode) || episode < 1 || episode > MAX_EPISODE) {
    return { ok: false, error: "invalid_episode" };
  }

  const kind = body.kind;
  if (typeof kind !== "string" || !(VIDEO_SOURCE_KINDS as readonly string[]).includes(kind)) {
    return { ok: false, error: "invalid_kind" };
  }

  const url = text(body.url);
  const urlOk = kind === "youtube" ? YOUTUBE_ID.test(url) : isHttpsUrl(url);
  if (!urlOk) return { ok: false, error: "invalid_url" };

  const label = body.label === undefined || body.label === null || body.label === "" ? "Ana kaynak" : text(body.label);
  if (label.length === 0 || label.length > 60) return { ok: false, error: "invalid_label" };

  const licenseHolder = text(body.licenseHolder);
  if (licenseHolder.length < 2 || licenseHolder.length > 200) return { ok: false, error: "license_holder_required" };
  const licenseProof = text(body.licenseProof);
  if (licenseProof.length < 10 || licenseProof.length > 1000) return { ok: false, error: "license_proof_required" };

  const subtitles: SubtitleInput[] = [];
  if (body.subtitles !== undefined && body.subtitles !== null) {
    if (!Array.isArray(body.subtitles) || body.subtitles.length > MAX_SUBTITLES) return { ok: false, error: "invalid_subtitles" };
    for (const raw of body.subtitles) {
      if (typeof raw !== "object" || raw === null) return { ok: false, error: "invalid_subtitles" };
      const track = raw as Record<string, unknown>;
      const trackUrl = text(track.url);
      const language = text(track.language);
      const trackLabel = text(track.label);
      const isVtt = isHttpsUrl(trackUrl) && new URL(trackUrl).pathname.toLowerCase().endsWith(".vtt");
      if (!isVtt || !LANGUAGE_TAG.test(language) || trackLabel.length === 0 || trackLabel.length > 60) {
        return { ok: false, error: "invalid_subtitles" };
      }
      subtitles.push({ language, label: trackLabel, url: trackUrl });
    }
  }

  const introStartSec = seconds(body.introStartSec);
  const introEndSec = seconds(body.introEndSec);
  const outroStartSec = seconds(body.outroStartSec);
  if (introStartSec === undefined || introEndSec === undefined || outroStartSec === undefined) {
    return { ok: false, error: "invalid_markers" };
  }
  if ((introStartSec === null) !== (introEndSec === null)) return { ok: false, error: "invalid_markers" };
  if (introStartSec !== null && introEndSec !== null && introStartSec >= introEndSec) return { ok: false, error: "invalid_markers" };

  return {
    ok: true,
    value: { episode, kind: kind as VideoSourceKind, url, label, licenseHolder, licenseProof, subtitles, introStartSec, introEndSec, outroStartSec },
  };
}
