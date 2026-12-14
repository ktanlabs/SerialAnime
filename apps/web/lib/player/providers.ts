import "server-only";

import { db, schema } from "@serialanime/db";

/**
 * Sağlayıcı ayarı ve sağlığı.
 *
 * Çözücü (resolve.py) sağlayıcı listesini buradan alır: ayar tablosundaki sıra ve açık/kapalı
 * durumu, üstüne devre kesici. Böylece bozuk bir site için kod dağıtımı gerekmez.
 */

/**
 * resolve.py'deki varsayılan sıra ile aynı olmalı (weeb-cli Türkçe sağlayıcıları).
 *
 * `weeb` başta: 14 Aralık 2026'da `animecix` ve `turkanime` boş liste döndürüyordu (ölü). Çalışan
 * sağlayıcı sona bırakılırsa çözücü her seferinde iki ölü siteye saniyeler harcar.
 */
export const DEFAULT_PROVIDER_ORDER = [
  "weeb",
  "animecix",
  "turkanime",
] as const;

/** Bu kadar ardışık başarısızlıktan sonra sağlayıcı kısa süre atlanır. */
const OPEN_AFTER_FAILURES = 3;
/** Devre kesici penceresi: bu süre içinde düşen sağlayıcı atlanır. */
const OPEN_WINDOW_MS = 30 * 60_000;

export interface ProviderState {
  name: string;
  enabled: boolean;
  priority: number;
  failures: number;
  successes: number;
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  lastDurationMs: number | null;
  /** Devre açık: sağlayıcı şu an atlanıyor. */
  open: boolean;
}

/** Bilinen sağlayıcı listesi: ayar tablosunda kayıt olmasa da görünür ve sıralanır. */
export function providerNames(): string[] {
  return [...DEFAULT_PROVIDER_ORDER];
}

export function isKnownProvider(name: string): boolean {
  return (DEFAULT_PROVIDER_ORDER as readonly string[]).includes(name);
}

export async function listProviderStates(): Promise<ProviderState[]> {
  const [settings, health] = await Promise.all([
    db
      .select({
        name: schema.playerProvider.name,
        enabled: schema.playerProvider.enabled,
        priority: schema.playerProvider.priority,
      })
      .from(schema.playerProvider)
      .catch(() => []),
    db
      .select({
        name: schema.providerHealth.name,
        successes: schema.providerHealth.successes,
        failures: schema.providerHealth.failures,
        lastSuccessAt: schema.providerHealth.lastSuccessAt,
        lastFailureAt: schema.providerHealth.lastFailureAt,
        lastDurationMs: schema.providerHealth.lastDurationMs,
      })
      .from(schema.providerHealth)
      .catch(() => []),
  ]);

  const settingByName = new Map(settings.map((row) => [row.name, row]));
  const healthByName = new Map(health.map((row) => [row.name, row]));
  const names = new Set<string>([...providerNames(), ...settingByName.keys(), ...healthByName.keys()]);
  const now = Date.now();

  return [...names]
    .map((name, index) => {
      const setting = settingByName.get(name);
      const state = healthByName.get(name);
      const failures = state?.failures ?? 0;
      const lastFailureAt = state?.lastFailureAt ?? null;
      const open =
        failures >= OPEN_AFTER_FAILURES &&
        lastFailureAt !== null &&
        now - lastFailureAt.getTime() < OPEN_WINDOW_MS;
      return {
        name,
        enabled: setting?.enabled ?? true,
        priority: setting?.priority ?? (index < DEFAULT_PROVIDER_ORDER.length ? index : 100),
        failures,
        successes: state?.successes ?? 0,
        lastSuccessAt: state?.lastSuccessAt ?? null,
        lastFailureAt,
        lastDurationMs: state?.lastDurationMs ?? null,
        open,
      };
    })
    .sort((left, right) => left.priority - right.priority || left.name.localeCompare(right.name));
}

/**
 * Çözücüye verilecek yönlendirme: öncelik sırası ve atlanacaklar.
 * Veritabanı okunamazsa boş liste döner; çözücü kendi varsayılan sırasını kullanır.
 */
export async function providerRouting(): Promise<{ priority: string[]; skip: string[] }> {
  const states = await listProviderStates().catch(() => []);
  const priority = states.filter((state) => state.enabled && !state.open).map((state) => state.name);
  const skip = states.filter((state) => !state.enabled || state.open).map((state) => state.name);
  return { priority, skip };
}

/** Yönetici ayarı: sağlayıcıyı aç/kapat, sırasını değiştir. */
export async function setProviderSetting(
  name: string,
  patch: { enabled?: boolean; priority?: number; note?: string | null },
): Promise<void> {
  const values = {
    name,
    enabled: patch.enabled ?? true,
    priority: patch.priority ?? 100,
    note: patch.note ?? null,
  };
  await db
    .insert(schema.playerProvider)
    .values(values)
    .onConflictDoUpdate({
      target: schema.playerProvider.name,
      set: {
        ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
        ...(patch.priority === undefined ? {} : { priority: patch.priority }),
        ...(patch.note === undefined ? {} : { note: patch.note }),
        updatedAt: new Date(),
      },
    });
}
