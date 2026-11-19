import "server-only";

import { and, asc, db, eq, inArray, isNull, schema, sql } from "@serialanime/db";
import { fromB64 } from "@serialanime/shared";

/**
 * Cihaz kayıtları (E2EE anahtarları).
 *
 * Mesajlaşmadan ayrı tutulur: sohbet akışı cihaz kaydı gerektirmez, bu kayıtlar yalnızca eski
 * istemcilerin açık anahtar sorgusu için tutulur. Sınır yoktur (`MAX_ACTIVE_DEVICES` sonsuz).
 */

export const MAX_ACTIVE_DEVICES = Number.POSITIVE_INFINITY;

export interface DeviceInfo {
  deviceId: string;
  userId: string;
  publicKey: string;
  label: string | null;
  createdAt: string;
  revoked: boolean;
}

function toDeviceInfo(row: typeof schema.device.$inferSelect): DeviceInfo {
  return {
    deviceId: row.id,
    userId: row.userId,
    publicKey: row.identityKeyPublic,
    label: row.label,
    createdAt: row.createdAt.toISOString(),
    revoked: row.revokedAt !== null,
  };
}

export async function listActiveDevices(userId: string): Promise<DeviceInfo[]> {
  const rows = await db
    .select()
    .from(schema.device)
    .where(and(eq(schema.device.userId, userId), isNull(schema.device.revokedAt)))
    .orderBy(asc(schema.device.createdAt));
  return rows.map(toDeviceInfo);
}

/** İptal edilmiş cihazlar DAHİL: eski mesajların gönderenini doğrulamak için açık anahtar gerekir. */
export async function listDevicesByIds(ids: string[]): Promise<DeviceInfo[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(schema.device)
    .where(inArray(schema.device.id, ids.slice(0, 50)));
  return rows.map(toDeviceInfo);
}

export type RegisterDeviceResult =
  { ok: true; deviceId: string } | { ok: false; error: "invalid_key" | "too_many_devices" };

export async function registerDevice(
  userId: string,
  publicKey: string,
  label: string | null,
): Promise<RegisterDeviceResult> {
  let valid = false;
  try {
    valid = /^[A-Za-z0-9+/]+={0,2}$/.test(publicKey) && fromB64(publicKey).length === 32;
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, error: "invalid_key" };

  const active = await listActiveDevices(userId);
  const same = active.find((device) => device.publicKey === publicKey);
  if (same) return { ok: true, deviceId: same.deviceId };

  const [created] = await db
    .insert(schema.device)
    .values({ userId, identityKeyPublic: publicKey, label: label?.trim().slice(0, 60) || null })
    .returning({ id: schema.device.id });
  return created ? { ok: true, deviceId: created.id } : { ok: false, error: "invalid_key" };
}

export async function revokeDevice(userId: string, deviceId: string): Promise<boolean> {
  const rows = await db
    .update(schema.device)
    .set({ revokedAt: sql`now()` })
    .where(
      and(
        eq(schema.device.id, deviceId),
        eq(schema.device.userId, userId),
        isNull(schema.device.revokedAt),
      ),
    )
    .returning({ id: schema.device.id });
  return rows.length > 0;
}
