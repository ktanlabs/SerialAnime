// Not: `server-only` bilerek YOK — `lib/auth/auth.ts` (Better Auth CLI de yükler) bu dosyayı içe aktarır; yalnızca sunucu kodundan kullanılır.
import { db, schema, sql } from "@serialanime/db";
import { FEATURE_FLAGS, type FeatureFlagKey } from "@serialanime/shared";

const TTL_MS = 15_000;
let cache: { at: number; values: Map<string, boolean> } | null = null;

async function load(): Promise<Map<string, boolean>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.values;
  const rows = await db.select({ key: schema.featureFlag.key, enabled: schema.featureFlag.enabled }).from(schema.featureFlag);
  const values = new Map(rows.map((row) => [row.key, row.enabled]));
  cache = { at: Date.now(), values };
  return values;
}

/** Bayrak açık mı? Satır yoksa ya da veritabanına ulaşılamazsa VARSAYILAN değer geçerlidir (bayrak hatası siteyi kapatmaz). */
export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  try {
    return (await load()).get(key) ?? FEATURE_FLAGS[key].default;
  } catch {
    return FEATURE_FLAGS[key].default;
  }
}

export async function listFeatureFlags() {
  const values = await load().catch(() => new Map<string, boolean>());
  return (Object.keys(FEATURE_FLAGS) as FeatureFlagKey[]).map((key) => ({
    key,
    label: FEATURE_FLAGS[key].label,
    description: FEATURE_FLAGS[key].description,
    enabled: values.get(key) ?? FEATURE_FLAGS[key].default,
  }));
}

export async function setFeatureFlag(key: FeatureFlagKey, enabled: boolean, userId: string): Promise<void> {
  await db
    .insert(schema.featureFlag)
    .values({ key, enabled, updatedBy: userId })
    .onConflictDoUpdate({ target: schema.featureFlag.key, set: { enabled, updatedBy: userId, updatedAt: sql`now()` } });
  cache = null;
}

