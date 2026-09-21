/**
 * Sürüm modeli (Modül 17 — Güncelleme sistemi).
 * Faz 0'da yalnızca tipler ve saf fonksiyonlar; DB kaydı Faz 7'de eklenir.
 */

export const RELEASE_CHANNELS = ["alpha", "beta", "stable"] as const;
export type ReleaseChannel = (typeof RELEASE_CHANNELS)[number];

export type BumpKind = "patch" | "minor" | "major";

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
}

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

export function isReleaseChannel(value: unknown): value is ReleaseChannel {
  return typeof value === "string" && (RELEASE_CHANNELS as readonly string[]).includes(value);
}

export function parseSemVer(input: string): SemVer {
  const match = SEMVER_RE.exec(input.trim());
  if (!match) {
    throw new Error(`Geçersiz sürüm numarası: "${input}" (beklenen biçim: 1.2.3)`);
  }
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function formatSemVer(v: SemVer): string {
  return `${v.major}.${v.minor}.${v.patch}`;
}

/** Yönetim panelinde "yayınla" denince sürüm otomatik artar. */
export function bumpVersion(current: string, kind: BumpKind): string {
  const v = parseSemVer(current);
  switch (kind) {
    case "major":
      return formatSemVer({ major: v.major + 1, minor: 0, patch: 0 });
    case "minor":
      return formatSemVer({ major: v.major, minor: v.minor + 1, patch: 0 });
    case "patch":
      return formatSemVer({ ...v, patch: v.patch + 1 });
  }
}

/** `/api/version` uç noktasının istemciyle paylaştığı sözleşme. */
export interface VersionInfo {
  /** Dağıtım kimliği (git SHA). İstemci kendi build kimliğiyle karşılaştırır. */
  buildId: string;
  /** Görünen sürüm numarası (semver). */
  version: string;
  channel: ReleaseChannel;
  /** ISO tarih; henüz DB kaydı yokken null. */
  releasedAt: string | null;
  /** Kısa sürüm notları; henüz DB kaydı yokken boş. */
  notes: string[];
}
