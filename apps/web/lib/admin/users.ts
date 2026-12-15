import "server-only";

import { and, db, desc, eq, ilike, inArray, or, schema, sql } from "@serialanime/db";
import { writeAuditLog } from "@/lib/moderation/audit";

export interface AdminUserRow {
  id: string;
  username: string | null;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  frozenAt: string | null;
  createdAt: string;
  roles: Array<{ id: string; name: string }>;
  activeSanctions: number;
}

export interface AdminUserSanction {
  id: number;
  type: string;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  issuedByUsername: string | null;
  active: boolean;
}

export async function listAdminUsers(query = "", limit = 40): Promise<AdminUserRow[]> {
  const term = query.trim().slice(0, 80);
  const condition = term
    ? or(
        ilike(schema.user.username, `%${term}%`),
        ilike(schema.user.email, `%${term}%`),
        ilike(schema.user.name, `%${term}%`),
      )
    : undefined;

  const rows = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      name: schema.user.name,
      email: schema.user.email,
      image: schema.user.image,
      emailVerified: schema.user.emailVerified,
      frozenAt: schema.user.frozenAt,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .where(condition)
    .orderBy(desc(schema.user.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);

  const [roleRows, sanctionRows] = await Promise.all([
    db
      .select({ userId: schema.userRole.userId, id: schema.role.id, name: schema.role.name })
      .from(schema.userRole)
      .innerJoin(schema.role, eq(schema.userRole.roleId, schema.role.id))
      .where(inArray(schema.userRole.userId, ids)),
    db
      .select({ userId: schema.userSanction.userId, n: sql<number>`count(*)::int` })
      .from(schema.userSanction)
      .where(
        and(
          inArray(schema.userSanction.userId, ids),
          sql`${schema.userSanction.revokedAt} is null`,
          or(sql`${schema.userSanction.expiresAt} is null`, sql`${schema.userSanction.expiresAt} > now()`),
        ),
      )
      .groupBy(schema.userSanction.userId),
  ]);

  const rolesByUser = new Map<string, Array<{ id: string; name: string }>>();
  for (const row of roleRows) {
    const list = rolesByUser.get(row.userId) ?? [];
    list.push({ id: row.id, name: row.name });
    rolesByUser.set(row.userId, list);
  }
  const sanctionsByUser = new Map(sanctionRows.map((row) => [row.userId, Number(row.n) || 0]));

  return rows.map((row) => ({
    ...row,
    frozenAt: row.frozenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    roles: rolesByUser.get(row.id) ?? [],
    activeSanctions: sanctionsByUser.get(row.id) ?? 0,
  }));
}

export async function listSanctionsForAdminUser(userId: string): Promise<AdminUserSanction[]> {
  const rows = await db
    .select({
      id: schema.userSanction.id,
      type: schema.userSanction.type,
      reason: schema.userSanction.reason,
      issuedAt: schema.userSanction.issuedAt,
      expiresAt: schema.userSanction.expiresAt,
      revokedAt: schema.userSanction.revokedAt,
      issuedByUsername: schema.user.username,
    })
    .from(schema.userSanction)
    .leftJoin(schema.user, eq(schema.userSanction.issuedBy, schema.user.id))
    .where(eq(schema.userSanction.userId, userId))
    .orderBy(desc(schema.userSanction.issuedAt))
    .limit(20);

  const now = Date.now();
  return rows.map((row) => ({
    ...row,
    issuedAt: row.issuedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    active: row.revokedAt === null && (row.expiresAt === null || row.expiresAt.getTime() > now),
  }));
}

export type UserAccountAction = "verify_email" | "freeze" | "unfreeze" | "revoke_sanction";

export type UserAccountActionResult = { ok: true } | { ok: false; error: "not_found" | "invalid_body" };

export async function applyUserAccountAction(params: {
  actorId: string;
  userId: string;
  action: UserAccountAction;
  sanctionId?: number;
}): Promise<UserAccountActionResult> {
  const [existing] = await db
    .select({ id: schema.user.id, emailVerified: schema.user.emailVerified, frozenAt: schema.user.frozenAt })
    .from(schema.user)
    .where(eq(schema.user.id, params.userId))
    .limit(1);
  if (!existing) return { ok: false, error: "not_found" };

  if (params.action === "verify_email") {
    await db.update(schema.user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(schema.user.id, params.userId));
    await writeAuditLog({ actorId: params.actorId, action: "user.verify_email", targetType: "user", targetId: params.userId });
    return { ok: true };
  }

  if (params.action === "freeze" || params.action === "unfreeze") {
    const frozenAt = params.action === "freeze" ? new Date() : null;
    await db.update(schema.user).set({ frozenAt, updatedAt: new Date() }).where(eq(schema.user.id, params.userId));
    await writeAuditLog({
      actorId: params.actorId,
      action: params.action === "freeze" ? "user.freeze" : "user.unfreeze",
      targetType: "user",
      targetId: params.userId,
    });
    return { ok: true };
  }

  if (!Number.isInteger(params.sanctionId) || (params.sanctionId ?? 0) < 1) return { ok: false, error: "invalid_body" };
  const updated = await db
    .update(schema.userSanction)
    .set({ revokedAt: new Date(), revokedBy: params.actorId })
    .where(
      and(
        eq(schema.userSanction.id, params.sanctionId as number),
        eq(schema.userSanction.userId, params.userId),
        sql`${schema.userSanction.revokedAt} is null`,
      ),
    )
    .returning({ id: schema.userSanction.id });
  if (updated.length === 0) return { ok: false, error: "not_found" };
  await writeAuditLog({
    actorId: params.actorId,
    action: "sanction.revoke",
    targetType: "user",
    targetId: params.userId,
    metadata: { sanctionId: params.sanctionId },
  });
  return { ok: true };
}
