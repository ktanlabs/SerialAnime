import { hashPassword } from "better-auth/crypto";
import {
  PASSWORD_ISSUE_MESSAGES,
  checkPasswordPolicy,
  validateBirthStep,
  validateUsername,
} from "@serialanime/shared";
import { and, db, eq, schema } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";
import { AVATAR_OPTIONS } from "@/lib/profile/avatars";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Google ile gelen hesabın kaydını tamamlar: kullanıcı adı, şifre, doğum tarihi, isteğe bağlı
 * profil fotoğrafı ve en sevilen anime. `sessionUserFromHeaders` bu hesabı kimliksiz saydığından
 * oturum burada doğrudan `auth.api.getSession` ile okunur. 13 yaşından küçükse hesap SİLİNİR.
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

  const [taken] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.username, username.value))
    .limit(1);
  if (taken) return jsonError("username_taken", 409);

  // Şifre zorunlu: Google ile gelen kullanıcı da e-posta + şifreyle giriş yapabilsin.
  if (typeof body.password !== "string" || body.password.length === 0) {
    return jsonError("invalid_password", 400);
  }
  const passwordCheck = checkPasswordPolicy(body.password, { username: username.value, email: current.email });
  if (!passwordCheck.ok) {
    return jsonError(`password_${passwordCheck.error}`, 400);
  }

  let image: string | null | undefined;
  if (typeof body.avatarKey === "string" && body.avatarKey.length > 0) {
    const option = AVATAR_OPTIONS.find((item) => item.key === body.avatarKey);
    if (!option) return jsonError("invalid_avatar", 400);
    image = option.src;
  }

  let favoriteAnimeId: number | null = null;
  if (body.favoriteAnimeId !== undefined && body.favoriteAnimeId !== null) {
    if (typeof body.favoriteAnimeId !== "number" || !Number.isInteger(body.favoriteAnimeId)) {
      return jsonError("invalid_favorite", 400);
    }
    const [anime] = await db
      .select({ id: schema.anime.id })
      .from(schema.anime)
      .where(eq(schema.anime.id, body.favoriteAnimeId))
      .limit(1);
    if (!anime) return jsonError("invalid_favorite", 400);
    favoriteAnimeId = anime.id;
  }

  await db
    .update(schema.user)
    .set({
      username: username.value,
      displayUsername: body.username.trim(),
      birthDate: birth.value.birthDate,
      onboardingCompleted: true,
      ...(image !== undefined ? { image } : {}),
      favoriteAnimeId,
    })
    .where(eq(schema.user.id, current.id));

  // Google hesabında şifre hesabı yoktur: e-posta + şifre girişi için kimlik bilgisi oluştur.
  const [credential] = await db
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(and(eq(schema.account.userId, current.id), eq(schema.account.providerId, "credential")))
    .limit(1);
  const passwordHash = await hashPassword(passwordCheck.value);
  if (credential) {
    await db.update(schema.account).set({ password: passwordHash }).where(eq(schema.account.id, credential.id));
  } else {
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: current.id,
      providerId: "credential",
      userId: current.id,
      password: passwordHash,
    });
  }

  return jsonOk({ ok: true });
}

export { PASSWORD_ISSUE_MESSAGES };
