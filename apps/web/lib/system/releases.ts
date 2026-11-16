import "server-only";

import { db, desc, schema, sql } from "@serialanime/db";
import {
  formatReleaseLabel,
  isReleaseChannel,
  nextReleaseVersion,
  validateReleaseNotes,
  type BumpKind,
  type ReleaseChannel,
  type VersionInfo,
} from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";
import { IS_PRODUCTION_DEPLOY } from "@/lib/core/site";
import pkg from "../../package.json";

type ReleaseRow = typeof schema.release.$inferSelect;

export interface ReleaseView {
  id: number;
  version: string;
  channel: ReleaseChannel;
  label: string;
  notes: string[];
  publishedAt: string;
}

function toChannel(value: string): ReleaseChannel {
  return isReleaseChannel(value) ? value : "stable";
}

function toView(row: ReleaseRow): ReleaseView {
  const channel = toChannel(row.channel);
  return {
    id: row.id,
    version: row.version,
    channel,
    label: formatReleaseLabel(row.version, channel),
    notes: row.notes,
    publishedAt: row.publishedAt.toISOString(),
  };
}

export async function getLatestRelease(): Promise<ReleaseRow | null> {
  const [row] = await db.select().from(schema.release).orderBy(desc(schema.release.id)).limit(1);
  return row ?? null;
}

export async function listReleases(limit = 50): Promise<ReleaseView[]> {
  const rows = await db.select().from(schema.release).orderBy(desc(schema.release.id)).limit(limit);
  return rows.map(toView);
}

/* ---------- /api/version ---------- */

const CACHE_TTL_MS = 10_000;
let cache: { value: VersionInfo; expiresAt: number } | null = null;

function fallbackInfo(): VersionInfo {
  const raw = process.env.APP_RELEASE_CHANNEL;
  const channel = isReleaseChannel(raw) ? raw : "alpha";
  return {
    releaseId: null,
    version: pkg.version,
    channel,
    label: formatReleaseLabel(pkg.version, channel),
    releasedAt: null,
    notes: [],
    announcedBuildId: null,
    announcedBuildTime: null,
  };
}

/**
 * İstemcilerin her 5 dakikada bir ve her odaklanmada yoklayacağı bilgi. Veritabanını korumak için
 * örnek başına 20 sn önbelleklenir (sunucusuz ortamda örnekler ayrı önbellek tutar; bir yayının tüm
 * istemcilere ulaşması en kötü ihtimalle bu kadar gecikir). Hata durumunda "duyuru yok" döner:
 * veritabanı düştü diye kimseye yanlış güncelleme ekranı gösterilmez, hata önbelleğe alınmaz.
 */
export async function getVersionInfo(): Promise<VersionInfo> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.value;

  let value: VersionInfo;
  try {
    const latest = await getLatestRelease();
    if (!latest) {
      value = fallbackInfo();
    } else {
      const view = toView(latest);
      value = {
        releaseId: view.id,
        version: view.version,
        channel: view.channel,
        label: view.label,
        releasedAt: view.publishedAt,
        notes: view.notes,
        announcedBuildId: latest.buildId,
        announcedBuildTime: latest.buildTime.toISOString(),
      };
    }
  } catch {
    return fallbackInfo();
  }

  cache = { value, expiresAt: now + CACHE_TTL_MS };
  return value;
}

/* ---------- Yayınlama ---------- */

export type PublishReleaseError =
  "not_production" | "build_unknown" | "version_conflict" | "notes_too_many" | "notes_too_long";

export type PublishReleaseResult =
  { ok: true; release: ReleaseView } | { ok: false; error: PublishReleaseError };

const PUBLISH_LOCK_KEY = 7001;

/**
 * Yeni bir sürüm yayınlar ve tüm istemcilere "Güncelleme geldi" duyurusunu başlatır.
 *
 * Yalnızca GERÇEK production dağıtımından çalışır: yayın, o anda çalışan derlemenin kimliğini
 * duyuru olarak kaydeder. Önizleme (preview) ya da yerel bir derlemeden yayınlamak, kullanıcıların
 * hiç alamayacağı bir derlemeyi duyurur ve herkese boşuna güncelleme ekranı gösterirdi.
 * Sürüm numarası, iki yöneticinin eşzamanlı yayınında sıralamanın bozulmaması için tek bir
 * danışma kilidi (advisory lock) altında hesaplanır.
 */
export async function publishRelease(params: {
  publishedBy: string;
  kind: BumpKind;
  channel: ReleaseChannel;
  notes: readonly string[];
}): Promise<PublishReleaseResult> {
  if (!IS_PRODUCTION_DEPLOY) return { ok: false, error: "not_production" };

  const buildId = process.env.NEXT_PUBLIC_BUILD_ID;
  const buildTimeRaw = process.env.NEXT_PUBLIC_BUILD_TIME;
  const buildTime = buildTimeRaw ? new Date(buildTimeRaw) : null;
  if (!buildId || buildId === "dev" || !buildTime || Number.isNaN(buildTime.getTime())) {
    return { ok: false, error: "build_unknown" };
  }

  const notes = validateReleaseNotes(params.notes);
  if (!notes.ok) return { ok: false, error: `notes_${notes.error}` };

  const inserted = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${PUBLISH_LOCK_KEY})`);
    const [latest] = await tx
      .select({ version: schema.release.version })
      .from(schema.release)
      .orderBy(desc(schema.release.id))
      .limit(1);
    const version = nextReleaseVersion(latest?.version ?? null, params.kind);

    const rows = await tx
      .insert(schema.release)
      .values({
        version,
        channel: params.channel,
        notes: notes.value,
        buildId,
        buildTime,
        publishedBy: params.publishedBy,
      })
      .onConflictDoNothing()
      .returning();
    return rows[0] ?? null;
  });

  if (!inserted) return { ok: false, error: "version_conflict" };

  cache = null; // Bu örnekte yeni duyuru hemen görünsün.
  await writeAuditLog({
    actorId: params.publishedBy,
    action: "release.publish",
    targetType: "release",
    targetId: String(inserted.id),
    metadata: { version: inserted.version, channel: params.channel, buildId },
  });

  return { ok: true, release: toView(inserted) };
}
