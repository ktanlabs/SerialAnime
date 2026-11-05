import "server-only";

import { db, eq, schema, sql } from "@serialanime/db";

export interface MalLink {
  malUsername: string;
  connectedAt: string;
}

export async function getMalLink(userId: string): Promise<MalLink | null> {
  const [row] = await db
    .select({ malUsername: schema.malAccount.malUsername, connectedAt: schema.malAccount.connectedAt })
    .from(schema.malAccount)
    .where(eq(schema.malAccount.userId, userId))
    .limit(1);
  return row ? { malUsername: row.malUsername, connectedAt: row.connectedAt.toISOString() } : null;
}

export async function saveMalLink(params: {
  userId: string;
  malUserId: string;
  malUsername: string;
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}): Promise<void> {
  const expiresAt = new Date(Date.now() + params.expiresInSeconds * 1000);
  await db
    .insert(schema.malAccount)
    .values({
      userId: params.userId,
      malUserId: params.malUserId,
      malUsername: params.malUsername,
      accessToken: params.accessToken,
      refreshToken: params.refreshToken,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: schema.malAccount.userId,
      set: {
        malUserId: params.malUserId,
        malUsername: params.malUsername,
        accessToken: params.accessToken,
        refreshToken: params.refreshToken,
        expiresAt,
        connectedAt: sql`now()`,
      },
    });
}

export async function removeMalLink(userId: string): Promise<void> {
  await db.delete(schema.malAccount).where(eq(schema.malAccount.userId, userId));
}

export interface MalCredentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export async function getMalCredentials(userId: string): Promise<MalCredentials | null> {
  const [row] = await db
    .select({ accessToken: schema.malAccount.accessToken, refreshToken: schema.malAccount.refreshToken, expiresAt: schema.malAccount.expiresAt })
    .from(schema.malAccount)
    .where(eq(schema.malAccount.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function updateMalTokens(userId: string, params: { accessToken: string; refreshToken: string; expiresInSeconds: number }): Promise<void> {
  await db
    .update(schema.malAccount)
    .set({
      accessToken: params.accessToken,
      refreshToken: params.refreshToken,
      expiresAt: new Date(Date.now() + params.expiresInSeconds * 1000),
    })
    .where(eq(schema.malAccount.userId, userId));
}
