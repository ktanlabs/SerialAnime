import { fail, ok, type Result } from "./result";

/**
 * Sürüm modeli (Modül 17 — Güncelleme sistemi). Saf fonksiyonlar burada; veritabanı kaydı ve
 * yayınlama akışı `apps/web/lib/system/releases.ts`'te.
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

/** İlk yayında taban: `minor` → 0.1.0, `major` → 1.0.0, `patch` → 0.0.1. */
export const INITIAL_RELEASE_BASE = "0.0.0";

/** Yayınlanacak bir sonraki sürüm numarası. Hiç yayın yoksa `INITIAL_RELEASE_BASE`'ten artar. */
export function nextReleaseVersion(latestVersion: string | null, kind: BumpKind): string {
  return bumpVersion(latestVersion ?? INITIAL_RELEASE_BASE, kind);
}

/** Görünen ad: kararlı sürümde "1.3.0", diğerlerinde "1.3.0-beta". */
export function formatReleaseLabel(version: string, channel: ReleaseChannel): string {
  return channel === "stable" ? version : `${version}-${channel}`;
}

export const RELEASE_NOTES_MAX_ITEMS = 12;
export const RELEASE_NOTE_MAX_LENGTH = 200;

export type ReleaseNotesError = "too_many" | "too_long";

export const RELEASE_NOTES_ERROR_MESSAGES: Record<ReleaseNotesError, string> = {
  too_many: `En fazla ${RELEASE_NOTES_MAX_ITEMS} not ekleyebilirsin.`,
  too_long: `Her not en fazla ${RELEASE_NOTE_MAX_LENGTH} karakter olabilir.`,
};

/** Notları kırpar, boş satırları atar ve sınırları uygular. Boş liste geçerlidir (notsuz yayın). */
export function validateReleaseNotes(
  lines: readonly string[],
): Result<string[], ReleaseNotesError> {
  const cleaned = lines
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
  if (cleaned.length > RELEASE_NOTES_MAX_ITEMS) return fail("too_many");
  if (cleaned.some((line) => Array.from(line).length > RELEASE_NOTE_MAX_LENGTH))
    return fail("too_long");
  return ok(cleaned);
}

/** `/api/version` uç noktasının istemciyle paylaştığı sözleşme. */
export interface VersionInfo {
  /**
   * Yayın kaydının kimliği (artan tamsayı). Her yeni yayında değişir; istemci "bu duyuruyu
   * gördüm mü?" kararını buna göre verir. Hiç yayın yoksa null.
   */
  releaseId: number | null;
  /** Duyurulan (yayınlanmış) son sürümün numarası; hiç yayın yoksa uygulama sürümü. */
  version: string;
  channel: ReleaseChannel;
  /** "1.3.0-beta" gibi görünen ad. */
  label: string;
  /** ISO tarih; hiç yayın yoksa null. */
  releasedAt: string | null;
  notes: string[];
  /**
   * Yayın anında ÇALIŞAN dağıtımın derleme kimliği ve zamanı. Hiç yayın yoksa ikisi de null
   * ve hiçbir istemci güncelleme istemi görmez (dağıtım yapmak tek başına bildirim göndermez).
   */
  announcedBuildId: string | null;
  announcedBuildTime: string | null;
}

/**
 * Yeni bir YAYIN duyurusu için "Güncelleme geldi" ekranının gösterilip gösterilmeyeceği.
 *
 * Sürüm yayınlamak, yeni bir dağıtım (deployment) gerektirmez: yönetici "Yayınla" dediğinde yeni bir
 * kayıt oluşur ve istemciler yalnızca kaydın kimliğine bakarak ekranı görür. Böylece aynı derleme
 * üzerinde yayınlanan bir sürüm de herkese ulaşır. İstemci, ekranı bir kez gösterip "Güncelle"ye
 * bastığında kimliği yerelde saklar; aynı duyuru için ekran tekrar açılmaz (döngü yok).
 */
export function shouldPromptRelease(input: {
  releaseId: number | null;
  acknowledgedReleaseId: number | null;
}): boolean {
  if (input.releaseId === null) return false;
  return input.releaseId !== input.acknowledgedReleaseId;
}

/** Derleme zamanları arasında bu farktan küçük sapmaları (yapılandırmanın birden çok kez okunması) yok say. */
export const UPDATE_TIME_TOLERANCE_MS = 60_000;

export interface UpdateCheckInput {
  clientBuildId: string;
  clientBuildTime: string | null;
  announcedBuildId: string | null;
  announcedBuildTime: string | null;
}

/**
 * İstemcide "Güncelleme geldi" ekranının gösterilip gösterilmeyeceği.
 *
 * DÖNGÜ GÜVENLİĞİ bu fonksiyonun asıl işi: yalnızca duyurulan derleme, istemcinin derlemesinden
 * KESİN OLARAK YENİ ise (aynı kimlik değil ve zaman farkı toleransı aşıyor) `true` döner.
 * Böylece (a) istemci zaten duyurulan ya da daha yeni bir derlemedeyse ekran çıkmaz, (b) "Güncelle"
 * sonrası yenilenen sayfa aynı ya da daha yeni derlemeye düştüğünden ekran tekrar çıkmaz.
 * Belirsiz her durumda (eksik/bozuk zaman, dev derlemesi, duyuru yok) sessizce `false` döner —
 * yanlış bir güncelleme ekranı, kaçırılmış bir ekrandan daha kötüdür.
 */
export function shouldPromptUpdate(input: UpdateCheckInput): boolean {
  if (input.clientBuildId === "dev") return false;
  if (input.announcedBuildId === null || input.announcedBuildTime === null) return false;
  if (input.clientBuildId === input.announcedBuildId) return false;

  const client = Date.parse(input.clientBuildTime ?? "");
  const announced = Date.parse(input.announcedBuildTime);
  if (Number.isNaN(client) || Number.isNaN(announced)) return false;

  return announced - client > UPDATE_TIME_TOLERANCE_MS;
}
