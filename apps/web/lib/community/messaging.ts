import "server-only";

import { and, asc, count, db, eq, gte, inArray, isNull, schema, sql } from "@serialanime/db";
import {
  calculateAge,
  canSendDirectMessage,
  isMessageReaction,
  MESSAGE_MAX_LENGTH,
  type ConversationLastMessage,
  type MessageReactionSummary,
  type MessageReplyPreview,
} from "@serialanime/shared";
import type { AnimeCard } from "@/lib/catalog/anime-card";
import { createNotification, findProfileByUsername, isBlockedEitherWay } from "@/lib/community/social";
import { decryptMessageText, encryptMessageText } from "@/lib/community/message-crypto";
import { getEnforcementState } from "@/lib/moderation/sanctions";

// Cihaz kayıtları `devices.ts`'e taşındı; eski çağrı yerleri bozulmasın diye buradan dışa açılır.
export {
  MAX_ACTIVE_DEVICES,
  listActiveDevices,
  listDevicesByIds,
  registerDevice,
  revokeDevice,
  type DeviceInfo,
  type RegisterDeviceResult,
} from "@/lib/community/devices";

/**
 * Mesajlaşma taşımacılığı.
 *
 * İçerik sunucuda AES-256-GCM ile şifrelenerek saklanır (`lib/community/message-crypto.ts`);
 * yalnızca konuşmanın taraflarına çözülmüş hâlde döner. Kullanıcıdan anahtar üretmesi, cihaz
 * kaydetmesi ya da herhangi bir kurulum yapması İSTENMEZ ve cihaz sınırı yoktur — Instagram/WhatsApp
 * web deneyimindeki gibi sohbet açılır ve yazılır.
 */
export const MAX_MESSAGE_LENGTH = MESSAGE_MAX_LENGTH;
const PENDING_MESSAGE_LIMIT = 3;
const MESSAGES_PER_MINUTE = 30;
const PAGE_SIZE = 100;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toDateString = (value: unknown): string =>
  typeof value === "string" ? value : new Date(value as Date).toISOString().slice(0, 10);

/* ---------------- izinler ---------------- */

export type DirectMessagePermission =
  "allowed" | "as_request" | "blocked" | "age_restricted" | "not_found" | "banned" | "frozen" | "muted";

/**
 * Kim kime yazabilir: engel/gizlilik/takip kuralı (`canSendDirectMessage`) + ÇOCUK GÜVENLİĞİ kuralı: 18 yaşından küçük ile
 * yetişkin hesap arasında mesajlaşma YOKTUR (kural tek yerde; gevşetilecekse burada değiştirilir).
 */
export async function directMessagePermission(
  senderId: string,
  recipientId: string,
): Promise<DirectMessagePermission> {
  if (senderId === recipientId) return "not_found";
  const rows = await db
    .select({
      id: schema.user.id,
      birthDate: schema.user.birthDate,
      isPrivate: schema.user.isPrivate,
      frozenAt: schema.user.frozenAt,
      deletionRequestedAt: schema.user.deletionRequestedAt,
      deletedAt: schema.user.deletedAt,
    })
    .from(schema.user)
    .where(inArray(schema.user.id, [senderId, recipientId]));
  const sender = rows.find((row) => row.id === senderId);
  const recipient = rows.find((row) => row.id === recipientId);
  if (!sender || !recipient || sender.deletedAt || recipient.deletedAt) return "not_found";

  // Yasaklanmış bir hesaba mesaj gönderilemez; sohbet banlı hesap yazamaz; dondurulmuş hesap mesaj almaz.
  const [senderState, recipientState] = await Promise.all([
    getEnforcementState(senderId).catch(() => ({ muted: false, chatBanned: false, banned: false })),
    getEnforcementState(recipientId).catch(() => ({ muted: false, chatBanned: false, banned: false })),
  ]);
  if (senderState.banned || recipientState.banned) return "banned";
  if (senderState.chatBanned) return "muted";
  if (recipient.frozenAt || recipient.deletionRequestedAt) return "frozen";

  const senderAge = calculateAge(toDateString(sender.birthDate));
  const recipientAge = calculateAge(toDateString(recipient.birthDate));
  if (senderAge === null || recipientAge === null) return "age_restricted";
  if ((senderAge < 18) !== (recipientAge < 18)) return "age_restricted";

  const [edge] = await db
    .select({ followerId: schema.follow.followerId })
    .from(schema.follow)
    .where(and(eq(schema.follow.followerId, senderId), eq(schema.follow.followingId, recipientId)))
    .limit(1);
  const blocked = await isBlockedEitherWay(senderId, recipientId);

  return canSendDirectMessage({
    recipientIsPrivate: Boolean(recipient.isPrivate),
    senderFollowsRecipient: Boolean(edge),
    recipientBlockedSender: blocked,
    senderBlockedRecipient: false,
  });
}

/* ---------------- konuşmalar ---------------- */

export interface ConversationSummary {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
  /** Bu kullanıcı için bekleyen istek mi (karşı taraf başlattı, henüz kabul edilmedi)? */
  isRequest: boolean;
  unread: number;
  lastAt: string;
  /** Gelen kutusunda gösterilen son mesaj (çözülemeyen kayıtta metin null). */
  lastMessage: ConversationLastMessage | null;
}

export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  const mine = await db
    .select({
      conversationId: schema.conversationMember.conversationId,
      pending: schema.conversationMember.pending,
      lastReadSeq: schema.conversationMember.lastReadSeq,
    })
    .from(schema.conversationMember)
    .where(eq(schema.conversationMember.userId, userId))
    .limit(100);
  if (mine.length === 0) return [];
  const ids = mine.map((row) => row.conversationId);

  const peers = await db
    .select({
      conversationId: schema.conversationMember.conversationId,
      id: schema.user.id,
      username: schema.user.username,
      image: schema.user.image,
    })
    .from(schema.conversationMember)
    .innerJoin(schema.user, eq(schema.conversationMember.userId, schema.user.id))
    .where(
      and(
        inArray(schema.conversationMember.conversationId, ids),
        sql`${schema.conversationMember.userId} <> ${userId}`,
      ),
    );
  const lastRows = await db
    .select({
      conversationId: schema.message.conversationId,
      lastAt: sql<string>`max(${schema.message.createdAt})`,
      lastSeq: sql<number>`max(${schema.message.seq})::int`,
    })
    .from(schema.message)
    .where(and(inArray(schema.message.conversationId, ids), isNull(schema.message.deletedAt)))
    .groupBy(schema.message.conversationId);
  const lastMessageRows =
    lastRows.length === 0
      ? []
      : await db
          .select({
            conversationId: schema.message.conversationId,
            seq: schema.message.seq,
            senderId: schema.message.senderId,
            ciphertext: schema.message.ciphertext,
            animeId: schema.message.animeId,
            createdAt: schema.message.createdAt,
          })
          .from(schema.message)
          .where(
            and(
              inArray(
                schema.message.conversationId,
                lastRows.map((row) => row.conversationId),
              ),
              inArray(
                schema.message.seq,
                lastRows.map((row) => row.lastSeq),
              ),
              isNull(schema.message.deletedAt),
            ),
          );

  const items = await Promise.all(
    mine.map(async (row) => {
      const [unread] = await db
        .select({ n: count() })
        .from(schema.message)
        .where(
          and(
            eq(schema.message.conversationId, row.conversationId),
            sql`${schema.message.senderId} <> ${userId}`,
            gte(schema.message.seq, row.lastReadSeq + 1),
            isNull(schema.message.deletedAt),
          ),
        );
      const peer = peers.find((candidate) => candidate.conversationId === row.conversationId);
      const last = lastRows.find((candidate) => candidate.conversationId === row.conversationId);
      const lastMessage = lastMessageRows.find(
        (candidate) =>
          candidate.conversationId === row.conversationId && candidate.seq === last?.lastSeq,
      );
      const lastText = lastMessage ? decryptMessageText(lastMessage.ciphertext) : null;
      const displayText =
        lastText === null
          ? null
          : lastText.trim().length > 0
            ? lastText.slice(0, 140)
            : lastMessage?.animeId
              ? "Anime kartı paylaştı"
              : "";
      return {
        id: row.conversationId,
        peer: { id: peer?.id ?? "", username: peer?.username ?? null, image: peer?.image ?? null },
        isRequest: row.pending,
        unread: unread?.n ?? 0,
        lastAt: last?.lastAt ? new Date(last.lastAt).toISOString() : new Date(0).toISOString(),
        lastMessage: lastMessage
          ? {
              text: displayText,
              mine: lastMessage.senderId === userId,
              at: lastMessage.createdAt.toISOString(),
            }
          : null,
      };
    }),
  );
  return items.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export type StartConversationResult =
  | { ok: true; conversationId: string; asRequest: boolean }
  | { ok: false; error: "blocked" | "age_restricted" | "not_found" | "banned" | "frozen" | "muted" };

export async function startConversation(
  senderId: string,
  recipientId: string,
): Promise<StartConversationResult> {
  const permission = await directMessagePermission(senderId, recipientId);
  if (permission !== "allowed" && permission !== "as_request") {
    return { ok: false, error: permission };
  }

  const mine = db
    .select({ id: schema.conversationMember.conversationId })
    .from(schema.conversationMember)
    .where(eq(schema.conversationMember.userId, senderId));
  const [existing] = await db
    .select({ id: schema.conversationMember.conversationId })
    .from(schema.conversationMember)
    .innerJoin(
      schema.conversation,
      eq(schema.conversationMember.conversationId, schema.conversation.id),
    )
    .where(
      and(
        eq(schema.conversationMember.userId, recipientId),
        inArray(schema.conversationMember.conversationId, mine),
        eq(schema.conversation.isGroup, false),
      ),
    )
    .limit(1);
  if (existing) return { ok: true, conversationId: existing.id, asRequest: false };

  const [created] = await db
    .insert(schema.conversation)
    .values({})
    .returning({ id: schema.conversation.id });
  if (!created) return { ok: false, error: "not_found" };
  const asRequest = permission === "as_request";
  await db.insert(schema.conversationMember).values([
    { conversationId: created.id, userId: senderId, pending: false },
    { conversationId: created.id, userId: recipientId, pending: asRequest },
  ]);
  return { ok: true, conversationId: created.id, asRequest };
}

export interface ConversationDetail {
  id: string;
  peer: { id: string; username: string | null; image: string | null; frozen?: boolean; deleted?: boolean };
  isRequest: boolean;
  peerPending: boolean;
  lastReadSeq: number;
  lastDeliveredSeq: number;
  /** Karşı tarafın son teslim/okundu sırası — kendi mesajlarımızın tikleri için. */
  peerLastDeliveredSeq: number;
  peerLastReadSeq: number;
  peerLastSeenAt: string | null;
  peerTyping: boolean;
}

export async function getConversationFor(
  userId: string,
  conversationId: string,
): Promise<ConversationDetail | null> {
  const members = await db
    .select({
      userId: schema.conversationMember.userId,
      pending: schema.conversationMember.pending,
      lastReadSeq: schema.conversationMember.lastReadSeq,
      lastDeliveredSeq: schema.conversationMember.lastDeliveredSeq,
      lastSeenAt: schema.conversationMember.lastSeenAt,
      typingAt: schema.conversationMember.typingAt,
      username: schema.user.username,
      image: schema.user.image,
      name: schema.user.name,
      isPrivate: schema.user.isPrivate,
      frozenAt: schema.user.frozenAt,
      deletedAt: schema.user.deletedAt,
    })
    .from(schema.conversationMember)
    .innerJoin(schema.user, eq(schema.conversationMember.userId, schema.user.id))
    .where(eq(schema.conversationMember.conversationId, conversationId));
  const me = members.find((member) => member.userId === userId);
  const peer = members.find((member) => member.userId !== userId);
  if (!me || !peer) return null;
  // Gizli hesap: karşılıklı takip yoksa özel mesaj içeriği görüntülenmez.
  if (peer.isPrivate && !peer.deletedAt) {
    const [follows] = await Promise.all([
      db
        .select({ x: sql`1` })
        .from(schema.follow)
        .where(
          sql`(${schema.follow.followerId} = ${userId} and ${schema.follow.followingId} = ${peer.userId}) or (${schema.follow.followerId} = ${peer.userId} and ${schema.follow.followingId} = ${userId})`,
        )
        .limit(1),
    ]);
    if (follows.length === 0) return null;
  }
  const typingCutoff = Date.now() - 5000;
  return {
    id: conversationId,
    peer: {
      id: peer.userId,
      username: peer.username,
      image: peer.image,
      frozen: Boolean(peer.frozenAt),
      deleted: Boolean(peer.deletedAt),
    },
    isRequest: me.pending,
    peerPending: peer.pending,
    lastReadSeq: me.lastReadSeq,
    lastDeliveredSeq: me.lastDeliveredSeq,
    peerLastDeliveredSeq: peer.lastDeliveredSeq,
    peerLastReadSeq: peer.lastReadSeq,
    peerLastSeenAt: peer.lastSeenAt ? peer.lastSeenAt.toISOString() : null,
    peerTyping: !!peer.typingAt && peer.typingAt.getTime() > typingCutoff,
  };
}

export interface MessageRow {
  id: string;
  seq: number;
  senderId: string;
  /** Çözülmüş metin. Kayıt çözülemiyorsa (anahtar değişmiş/bozuk) null. */
  text: string | null;
  anime: AnimeCard | null;
  createdAt: string;
  editedAt: string | null;
  replyTo: MessageReplyPreview | null;
  reactions: MessageReactionSummary[];
}

export interface MessagePage {
  messages: MessageRow[];
  /** Karşı tarafın teslim/okundu ilerlemesi — kendi mesajlarımızın tikleri için. */
  receipts: { peerLastDeliveredSeq: number; peerLastReadSeq: number; peerLastSeenAt: string | null; peerTyping: boolean };
}

/** Mesaj listesine alıntı ve tepkileri tek seferde ekler (N+1 sorgu yok). */
async function decorateMessages(
  userId: string,
  rows: (typeof schema.message.$inferSelect)[],
): Promise<MessageRow[]> {
  const replyIds = rows
    .map((row) => row.replyToId)
    .filter((id): id is string => typeof id === "string");
  const quoted =
    replyIds.length === 0
      ? []
      : await db
          .select({
            id: schema.message.id,
            senderId: schema.message.senderId,
            ciphertext: schema.message.ciphertext,
          })
          .from(schema.message)
          .where(inArray(schema.message.id, replyIds));

  const reactions =
    rows.length === 0
      ? []
      : await db
          .select({
            messageId: schema.messageReaction.messageId,
            userId: schema.messageReaction.userId,
            emoji: schema.messageReaction.emoji,
          })
          .from(schema.messageReaction)
          .where(
            inArray(
              schema.messageReaction.messageId,
              rows.map((row) => row.id),
            ),
          );

  const animeIds = [...new Set(rows.map((row) => row.animeId).filter((id): id is number => id !== null))];
  const animeMap =
    animeIds.length > 0
      ? new Map(
          (
            await db
              .select({
                id: schema.anime.id,
                slug: schema.anime.slug,
                displayTitle: schema.anime.displayTitle,
                coverUrl: schema.anime.coverUrl,
                episodes: schema.anime.episodes,
                seasonYear: schema.anime.seasonYear,
              })
              .from(schema.anime)
              .where(inArray(schema.anime.id, animeIds))
          ).map((row) => [
            row.id,
            {
              id: row.id,
              slug: row.slug,
              title: row.displayTitle,
              coverUrl: row.coverUrl,
              episodes: row.episodes,
              seasonYear: row.seasonYear,
            } satisfies AnimeCard,
          ]),
        )
      : new Map<number, AnimeCard>();

  const byMessage = new Map<string, Map<string, { count: number; mine: boolean }>>();
  for (const reaction of reactions) {
    const emojis = byMessage.get(reaction.messageId) ?? new Map();
    const current = emojis.get(reaction.emoji) ?? { count: 0, mine: false };
    emojis.set(reaction.emoji, {
      count: current.count + 1,
      mine: current.mine || reaction.userId === userId,
    });
    byMessage.set(reaction.messageId, emojis);
  }

  return rows.map((row) => {
    const source = quoted.find((candidate) => candidate.id === row.replyToId);
    const emojis = byMessage.get(row.id);
    return {
      id: row.id,
      seq: row.seq,
      senderId: row.senderId,
      text: decryptMessageText(row.ciphertext),
      anime: row.animeId ? (animeMap.get(row.animeId) ?? null) : null,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt ? row.editedAt.toISOString() : null,
      replyTo: source
        ? {
            id: source.id,
            senderId: source.senderId,
            text: decryptMessageText(source.ciphertext),
          }
        : null,
      reactions: emojis
        ? Array.from(emojis.entries()).map(([emoji, value]) => ({ emoji, ...value }))
        : [],
    };
  });
}

export async function listMessages(
  userId: string,
  conversationId: string,
  afterSeq: number,
): Promise<MessagePage | null> {
  const conversation = await getConversationFor(userId, conversationId);
  if (!conversation) return null;
  const rows = await db
    .select()
    .from(schema.message)
    .where(
      and(
        eq(schema.message.conversationId, conversationId),
        gte(schema.message.seq, afterSeq + 1),
        isNull(schema.message.deletedAt),
      ),
    )
    .orderBy(asc(schema.message.seq))
    .limit(PAGE_SIZE);
  return {
    messages: await decorateMessages(userId, rows),
    receipts: {
      peerLastDeliveredSeq: conversation.peerLastDeliveredSeq,
      peerLastReadSeq: conversation.peerLastReadSeq,
      peerLastSeenAt: conversation.peerLastSeenAt,
      peerTyping: conversation.peerTyping,
    },
  };
}

export type SendMessageResult =
  | { ok: true; seq: number }
  | {
      ok: false;
      error:
        | "not_found"
        | "blocked"
        | "banned"
        | "age_restricted"
        | "invalid_text"
        | "invalid_reply"
        | "request_pending"
        | "rate_limited"
        | "insert_failed";
    };

/**
 * Düz metni sınırlar içinde doğrular (boş mesaj yok, en fazla `MAX_MESSAGE_LENGTH`).
 * Yalnızca boşluktan oluşan mesajlar da reddedilir.
 */
export function normalizeMessageText(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const text = input.replace(/\r\n/g, "\n").trim();
  if (text.length === 0) return null;
  if (Array.from(text).length > MAX_MESSAGE_LENGTH) return null;
  return text;
}

export async function sendMessage(
  senderId: string,
  conversationId: string,
  rawText: unknown,
  replyToId?: unknown,
  animeId?: unknown,
): Promise<SendMessageResult> {
  const conversation = await getConversationFor(senderId, conversationId);
  if (!conversation) return { ok: false, error: "not_found" };

  const permission = await directMessagePermission(senderId, conversation.peer.id);
  if (
    permission === "blocked" ||
    permission === "age_restricted" ||
    permission === "banned" ||
    permission === "not_found"
  ) {
    return { ok: false, error: permission === "not_found" ? "not_found" : permission };
  }

  const resolvedAnimeId =
    animeId === undefined || animeId === null
      ? null
      : typeof animeId === "number" && Number.isInteger(animeId)
        ? animeId
        : null;
  if (animeId !== undefined && animeId !== null && resolvedAnimeId === null) {
    return { ok: false, error: "invalid_text" };
  }
  if (resolvedAnimeId !== null) {
    const [anime] = await db
      .select({ id: schema.anime.id })
      .from(schema.anime)
      .where(eq(schema.anime.id, resolvedAnimeId))
      .limit(1);
    if (!anime) return { ok: false, error: "invalid_text" };
  }
  const text = normalizeMessageText(rawText);
  if (text === null && resolvedAnimeId === null) return { ok: false, error: "invalid_text" };
  const safeText = text ?? "";

  /** Alıntı yalnızca aynı konuşmada, silinmemiş bir mesaja yapılabilir. */
  let quotedId: string | null = null;
  if (replyToId !== undefined && replyToId !== null) {
    if (typeof replyToId !== "string" || !UUID_RE.test(replyToId)) {
      return { ok: false, error: "invalid_reply" };
    }
    const [target] = await db
      .select({ id: schema.message.id })
      .from(schema.message)
      .where(
        and(
          eq(schema.message.id, replyToId),
          eq(schema.message.conversationId, conversationId),
          isNull(schema.message.deletedAt),
        ),
      )
      .limit(1);
    if (!target) return { ok: false, error: "invalid_reply" };
    quotedId = replyToId;
  }

  const ciphertext = encryptMessageText(safeText);

  /* Kötüye kullanım sınırları. */
  const [recent] = await db
    .select({ n: count() })
    .from(schema.message)
    .where(
      and(
        eq(schema.message.senderId, senderId),
        sql`${schema.message.createdAt} > now() - interval '1 minute'`,
      ),
    );
  if ((recent?.n ?? 0) >= MESSAGES_PER_MINUTE) return { ok: false, error: "rate_limited" };

  if (conversation.peerPending) {
    const [sent] = await db
      .select({ n: count() })
      .from(schema.message)
      .where(
        and(
          eq(schema.message.conversationId, conversationId),
          eq(schema.message.senderId, senderId),
        ),
      );
    if ((sent?.n ?? 0) >= PENDING_MESSAGE_LIMIT) return { ok: false, error: "request_pending" };
  }

  /* Sıra numarası: konuşma içinde artan; benzersiz indeks yarışta çakışmayı yakalar, birkaç kez denenir. */
  for (let attempt = 0; attempt < 4; attempt++) {
    const [last] = await db
      .select({ seq: sql<number>`coalesce(max(${schema.message.seq}), 0)::int` })
      .from(schema.message)
      .where(eq(schema.message.conversationId, conversationId));
    const seq = (last?.seq ?? 0) + 1;
    try {
      await db
        .insert(schema.message)
        .values({ conversationId, senderId, seq, ciphertext, replyToId: quotedId, animeId: resolvedAnimeId });
      // Alıcıya mesaj bildirimi gönder (aynı konuşma için 5 dakikada tek bildirim).
      await createNotification({
        userId: conversation.peer.id,
        type: "message",
        actorId: senderId,
        targetType: "conversation",
        targetId: conversationId,
      }).catch(() => undefined);
      if (conversation.isRequest) {
        // Bekleyen isteğin alıcısı yanıt verince istek örtük olarak kabul edilir.
        await db
          .update(schema.conversationMember)
          .set({ pending: false })
          .where(
            and(
              eq(schema.conversationMember.conversationId, conversationId),
              eq(schema.conversationMember.userId, senderId),
            ),
          );
      }
      return { ok: true, seq };
    } catch (error) {
      if ((error as { code?: string }).code !== "23505")
        return { ok: false, error: "insert_failed" };
    }
  }
  return { ok: false, error: "insert_failed" };
}

export async function markRead(
  userId: string,
  conversationId: string,
  seq: number,
): Promise<boolean> {
  const rows = await db
    .update(schema.conversationMember)
    .set({
      lastReadSeq: sql`greatest(${schema.conversationMember.lastReadSeq}, ${seq})`,
      // Okumak teslimi de kapsar; teslim sırası asla okundu sırasının gerisinde kalmaz.
      lastDeliveredSeq: sql`greatest(${schema.conversationMember.lastDeliveredSeq}, ${seq})`,
      lastSeenAt: sql`now()`,
    })
    .where(
      and(
        eq(schema.conversationMember.conversationId, conversationId),
        eq(schema.conversationMember.userId, userId),
      ),
    )
    .returning({ id: schema.conversationMember.conversationId });
  return rows.length > 0;
}

/** İstek alıcısı: kabul → konuşma açılır; reddet → konuşma (ve şifreli mesajlar) silinir. */
export async function respondToRequest(
  userId: string,
  conversationId: string,
  accept: boolean,
): Promise<boolean> {
  const [member] = await db
    .select({ pending: schema.conversationMember.pending })
    .from(schema.conversationMember)
    .where(
      and(
        eq(schema.conversationMember.conversationId, conversationId),
        eq(schema.conversationMember.userId, userId),
      ),
    )
    .limit(1);
  if (!member?.pending) return false;
  if (accept) {
    await db
      .update(schema.conversationMember)
      .set({ pending: false })
      .where(
        and(
          eq(schema.conversationMember.conversationId, conversationId),
          eq(schema.conversationMember.userId, userId),
        ),
      );
  } else {
    await db.delete(schema.conversation).where(eq(schema.conversation.id, conversationId));
  }
  return true;
}

/** Kendi mesajını siler: yumuşak silme, satır kalır (sıra numarası bozulmaz) ama kimseye gösterilmez. */
export async function deleteMessage(
  userId: string,
  conversationId: string,
  messageId: string,
): Promise<boolean> {
  const rows = await db
    .update(schema.message)
    .set({ deletedAt: sql`now()` })
    .where(
      and(
        eq(schema.message.id, messageId),
        eq(schema.message.conversationId, conversationId),
        eq(schema.message.senderId, userId),
        isNull(schema.message.deletedAt),
      ),
    )
    .returning({ id: schema.message.id });
  return rows.length > 0;
}

export type EditMessageResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "forbidden" | "invalid_text" };

/** Kendi mesajını düzenler. Sıra numarası ve konumu değişmez; `edited_at` işaretlenir. */
export async function editMessage(
  userId: string,
  conversationId: string,
  messageId: string,
  rawText: unknown,
): Promise<EditMessageResult> {
  const text = normalizeMessageText(rawText);
  if (text === null) return { ok: false, error: "invalid_text" };

  const [row] = await db
    .select({ senderId: schema.message.senderId, deletedAt: schema.message.deletedAt })
    .from(schema.message)
    .where(
      and(
        eq(schema.message.id, messageId),
        eq(schema.message.conversationId, conversationId),
      ),
    )
    .limit(1);
  if (!row || row.deletedAt) return { ok: false, error: "not_found" };
  if (row.senderId !== userId) return { ok: false, error: "forbidden" };

  await db
    .update(schema.message)
    .set({ ciphertext: encryptMessageText(text), editedAt: sql`now()` })
    .where(eq(schema.message.id, messageId));
  return { ok: true };
}

async function reactionSummaries(
  userId: string,
  messageId: string,
): Promise<MessageReactionSummary[]> {
  const rows = await db
    .select({
      userId: schema.messageReaction.userId,
      emoji: schema.messageReaction.emoji,
    })
    .from(schema.messageReaction)
    .where(eq(schema.messageReaction.messageId, messageId));
  const grouped = new Map<string, MessageReactionSummary>();
  for (const row of rows) {
    const current = grouped.get(row.emoji) ?? { emoji: row.emoji, count: 0, mine: false };
    grouped.set(row.emoji, {
      emoji: row.emoji,
      count: current.count + 1,
      mine: current.mine || row.userId === userId,
    });
  }
  return Array.from(grouped.values());
}

export type ToggleReactionResult =
  | { ok: true; reactions: MessageReactionSummary[] }
  | { ok: false; error: "not_found" | "invalid_emoji" };

/** Tepki bırakır; aynı emoji tekrar gönderilirse tepkiyi kaldırır (aç/kapa). */
export async function toggleReaction(
  userId: string,
  conversationId: string,
  messageId: string,
  emoji: unknown,
): Promise<ToggleReactionResult> {
  if (!isMessageReaction(emoji)) return { ok: false, error: "invalid_emoji" };
  if (!(await getConversationFor(userId, conversationId))) return { ok: false, error: "not_found" };

  const [target] = await db
    .select({ id: schema.message.id })
    .from(schema.message)
    .where(
      and(
        eq(schema.message.id, messageId),
        eq(schema.message.conversationId, conversationId),
        isNull(schema.message.deletedAt),
      ),
    )
    .limit(1);
  if (!target) return { ok: false, error: "not_found" };

  const [existing] = await db
    .select({ emoji: schema.messageReaction.emoji })
    .from(schema.messageReaction)
    .where(
      and(
        eq(schema.messageReaction.messageId, messageId),
        eq(schema.messageReaction.userId, userId),
        eq(schema.messageReaction.emoji, emoji),
      ),
    )
    .limit(1);

  if (existing) {
    await db
      .delete(schema.messageReaction)
      .where(
        and(
          eq(schema.messageReaction.messageId, messageId),
          eq(schema.messageReaction.userId, userId),
          eq(schema.messageReaction.emoji, emoji),
        ),
      );
  } else {
    await db
      .insert(schema.messageReaction)
      .values({ messageId, userId, emoji })
      .onConflictDoNothing();
  }

  return { ok: true, reactions: await reactionSummaries(userId, messageId) };
}

/** Cihaz mesajları aldı: teslim sırası ileri taşınır (asla geri gitmez). */
export async function markTyping(userId: string, conversationId: string): Promise<boolean> {
  const rows = await db
    .update(schema.conversationMember)
    .set({ typingAt: sql`now()`, lastSeenAt: sql`now()` })
    .where(
      and(
        eq(schema.conversationMember.conversationId, conversationId),
        eq(schema.conversationMember.userId, userId),
      ),
    )
    .returning({ id: schema.conversationMember.conversationId });
  return rows.length > 0;
}

export async function markDelivered(
  userId: string,
  conversationId: string,
  seq: number,
): Promise<boolean> {
  const rows = await db
    .update(schema.conversationMember)
    .set({
      lastDeliveredSeq: sql`greatest(${schema.conversationMember.lastDeliveredSeq}, ${seq})`,
      lastSeenAt: sql`now()`,
    })
    .where(
      and(
        eq(schema.conversationMember.conversationId, conversationId),
        eq(schema.conversationMember.userId, userId),
      ),
    )
    .returning({ id: schema.conversationMember.conversationId });
  return rows.length > 0;
}

/**
 * Sohbeti kullanıcının listesinden kaldırır. İki taraf da kaldırdıysa konuşma ve şifreli mesajlar
 * (FK cascade) silinir; tek taraf kaldırdıysa karşı taraf konuşmayı görmeye devam eder.
 */
export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  const removed = await db
    .delete(schema.conversationMember)
    .where(
      and(
        eq(schema.conversationMember.conversationId, conversationId),
        eq(schema.conversationMember.userId, userId),
      ),
    )
    .returning({ userId: schema.conversationMember.userId });
  if (removed.length === 0) return false;

  const [left] = await db
    .select({ n: count() })
    .from(schema.conversationMember)
    .where(eq(schema.conversationMember.conversationId, conversationId));
  if ((left?.n ?? 0) === 0) {
    await db.delete(schema.conversation).where(eq(schema.conversation.id, conversationId));
  }
  return true;
}

/** `/mesajlar/@kullanıcı` adresi: kullanıcıyı çözer, konuşmayı bulur veya başlatır. */
export type ResolveConversationResult =
  | { ok: true; conversationId: string; username: string }
  | {
      ok: false;
      error: "not_found" | "blocked" | "banned" | "age_restricted" | "self" | "invalid" | "frozen" | "muted";
    };

export async function resolveConversationWithUsername(
  userId: string,
  rawUsername: string,
): Promise<ResolveConversationResult> {
  const username = rawUsername.trim().replace(/^@+/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return { ok: false, error: "invalid" };

  const profile = await findProfileByUsername(username);
  if (!profile) return { ok: false, error: "not_found" };
  if (profile.id === userId) return { ok: false, error: "self" };

  const result = await startConversation(userId, profile.id);
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    conversationId: result.conversationId,
    username: profile.username ?? username,
  };
}
