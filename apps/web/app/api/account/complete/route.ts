import { validateBirthStep, validateUsername } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Google ile gelen hesabın kaydını tamamlar: kullanıcı adı + doğum tarihi (+ şartların kabulü).
 * `sessionUserFromHeaders` bu hesabı kimliksiz saydığından oturum burada doğrudan `auth.api.getSession` ile okunur.
 * 13 yaşından küçükse hesap SİLİNİR (yaş sınırı). Doğum tarihi yalnızca bu akışta, bir kez yazılır.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return jsonError("unauthorized", 401);
  const current = session.user as typeof session.user & { onboardingCompleted?: boolean };
  if (current.onboardingCompleted !== false) return jsonError("already_completed", 409);

  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string" || typeof body.birthDate !== "string" || body.acceptTerms !== true) {
    return jsonError("invalid_body", 400);
  }

  const birth = validateBirthStep(body.birthDate);
  if (!birth.ok) {
    if (birth.error === "under_min_age") {
      await db.delete(schema.user).where(eq(schema.user.id, current.id)); // oturumlar/hesaplar cascade ile silinir
      return jsonError("under_age", 403);
    }
    return jsonError("invalid_birth_date", 400);
  }

  const username = validateUsername(body.username);
  if (!username.ok) return jsonError("invalid_username", 400);

  const [taken] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.username, username.value)).limit(1);
  if (taken) return jsonError("username_taken", 409);

  await db
    .update(schema.user)
    .set({ username: username.value, displayUsername: body.username.trim(), birthDate: birth.value.birthDate, onboardingCompleted: true })
    .where(eq(schema.user.id, current.id));
  return jsonOk({ ok: true });
}
