import "server-only";

import { db, desc, eq, schema } from "@serialanime/db";
import { isSanctionAppealStatus, isSanctionType, type SanctionAppealStatus, type SanctionType } from "@serialanime/shared";

export interface AdminSanctionRow {
  id: number;
  type: SanctionType;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  username: string | null;
  active: boolean;
  appealStatus: SanctionAppealStatus | null;
  appealMessage: string | null;
  appealSubmittedAt: string | null;
  appealReviewNote: string | null;
}

/** Son yaptırımlar: hedef kullanıcı, tür ve süre ile birlikte. Okuma amaçlıdır. */
export async function listRecentSanctions(limit = 60): Promise<AdminSanctionRow[]> {
  const rows = await db
    .select({
      id: schema.userSanction.id,
      type: schema.userSanction.type,
      reason: schema.userSanction.reason,
      issuedAt: schema.userSanction.issuedAt,
      expiresAt: schema.userSanction.expiresAt,
      revokedAt: schema.userSanction.revokedAt,
      appealStatus: schema.userSanction.appealStatus,
      appealMessage: schema.userSanction.appealMessage,
      appealSubmittedAt: schema.userSanction.appealSubmittedAt,
      appealReviewNote: schema.userSanction.appealReviewNote,
      username: schema.user.username,
    })
    .from(schema.userSanction)
    .leftJoin(schema.user, eq(schema.userSanction.userId, schema.user.id))
    .orderBy(desc(schema.userSanction.issuedAt))
    .limit(limit);

  const now = Date.now();
  return rows
    .filter((row): row is typeof row & { type: SanctionType } => isSanctionType(row.type))
    .map((row) => ({
      id: row.id,
      type: row.type,
      reason: row.reason,
      issuedAt: row.issuedAt.toISOString(),
      expiresAt: row.expiresAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      username: row.username,
      active: row.revokedAt === null && (row.expiresAt === null || row.expiresAt.getTime() > now),
      appealStatus: isSanctionAppealStatus(row.appealStatus) ? row.appealStatus : null,
      appealMessage: row.appealMessage,
      appealSubmittedAt: row.appealSubmittedAt?.toISOString() ?? null,
      appealReviewNote: row.appealReviewNote,
    }));
}
