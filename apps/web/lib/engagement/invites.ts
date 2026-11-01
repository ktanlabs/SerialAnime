import "server-only";

import { count, db, eq, schema } from "@serialanime/db";
import { INVITE_CODE_ALPHABET, INVITE_CODE_LENGTH, INVITE_REWARD, isValidInviteCodeFormat, normalizeInviteCode } from "@serialanime/shared";
import { awardBadge, awardCredits, awardXp } from "@/lib/engagement/gamification";

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_CODE_LENGTH));
  return Array.from(bytes, (b) => INVITE_CODE_ALPHABET[b % INVITE_CODE_ALPHABET.length]).join("");
}

/** Kullanıcının kalıcı davet kodu; yoksa üretir (çakışma ihtimali son derece düşük, birkaç deneme yeterli). */
export async function getOrCreateInviteCode(userId: string): Promise<string> {
  const [existing] = await db.select({ code: schema.invite.code }).from(schema.invite).where(eq(schema.invite.inviterId, userId)).limit(1);
  if (existing) return existing.code;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = randomCode();
    const inserted = await db.insert(schema.invite).values({ code, inviterId: userId }).onConflictDoNothing().returning({ code: schema.invite.code });
    if (inserted[0]) return inserted[0].code;
  }
  throw new Error("Davet kodu üretilemedi.");
}

export async function countSuccessfulInvites(userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(schema.inviteRedemption).where(eq(schema.inviteRedemption.inviterId, userId));
  return row?.n ?? 0;
}

export type RedeemInviteResult = { ok: true } | { ok: false; error: "invalid_code" | "self_invite" | "already_redeemed" };

/**
 * Bir davet kodunu kullanır. `invitedUserId` üzerindeki PRIMARY KEY, bir kullanıcının yalnızca
 * bir kez "davet edildi" sayılmasını garanti eder — yarış koşulunda bile çifte ödül verilmez.
 * Hem davet eden hem davet edilen ödüllendirilir (starter prompt: "davet eden ve edilen için
 * özel rozet ve ekstra XP").
 */
export async function redeemInvite(invitedUserId: string, rawCode: string): Promise<RedeemInviteResult> {
  const code = normalizeInviteCode(rawCode);
  if (!isValidInviteCodeFormat(code)) return { ok: false, error: "invalid_code" };

  const [invite] = await db.select({ inviterId: schema.invite.inviterId }).from(schema.invite).where(eq(schema.invite.code, code)).limit(1);
  if (!invite) return { ok: false, error: "invalid_code" };
  if (invite.inviterId === invitedUserId) return { ok: false, error: "self_invite" };

  const inserted = await db
    .insert(schema.inviteRedemption)
    .values({ invitedUserId, inviterId: invite.inviterId, code })
    .onConflictDoNothing()
    .returning({ invitedUserId: schema.inviteRedemption.invitedUserId });
  if (inserted.length === 0) return { ok: false, error: "already_redeemed" };

  await Promise.all([
    awardXp(invite.inviterId, INVITE_REWARD.inviterXp, "invite_accepted", `invite_xp:${invite.inviterId}:${invitedUserId}`),
    awardCredits(invite.inviterId, INVITE_REWARD.inviterCredits, "invite_accepted", `invite_credits:${invite.inviterId}:${invitedUserId}`),
    awardBadge(invite.inviterId, "davetci", 0), // XP ödülü yukarıda zaten verildi; rozet ayrıca ekstra XP vermesin.
    awardXp(invitedUserId, INVITE_REWARD.inviteeXp, "invite_welcome", `invite_welcome_xp:${invitedUserId}`),
    awardCredits(invitedUserId, INVITE_REWARD.inviteeCredits, "invite_welcome", `invite_welcome_credits:${invitedUserId}`),
  ]);

  return { ok: true };
}
