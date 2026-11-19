/**
 * Mesajlaşma sözleşmesi (Faz 11).
 *
 * Web, mobil ve TV aynı kuralları kullanır: metin sınırı, tepki listesi, teslim/okundu durumu.
 * Mesaj içeriği sunucuda şifreli saklanır; burada yalnızca biçim ve durum kuralları vardır.
 */

export const MESSAGE_MAX_LENGTH = 2000;

/** Bir mesaja bırakılabilecek tepkiler. Listede olmayan bir değer sunucuda reddedilir. */
export const MESSAGE_REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "🔥"] as const;

export type MessageReactionEmoji = (typeof MESSAGE_REACTIONS)[number];

export function isMessageReaction(value: unknown): value is MessageReactionEmoji {
  return typeof value === "string" && (MESSAGE_REACTIONS as readonly string[]).includes(value);
}

/** Mesaj altında gösterilen tepki özeti: kimin bıraktığı değil, kaç kişi ve benim olup olmadığı. */
export interface MessageReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
}

/** Alıntılanan mesajın kısa gösterimi. `text` çözülemezse null olur. */
export interface MessageReplyPreview {
  id: string;
  senderId: string;
  text: string | null;
}

/**
 * Gönderenin gördüğü teslim durumu:
 * - `sent`: sunucuya yazıldı, karşı cihaza ulaştığı bilinmiyor.
 * - `delivered`: karşı tarafın cihazına ulaştı.
 * - `read`: karşı taraf sohbeti bu mesaja kadar okudu.
 */
export type MessageDeliveryState = "sent" | "delivered" | "read";

export function messageDeliveryState(
  seq: number,
  peerDeliveredSeq: number,
  peerReadSeq: number,
): MessageDeliveryState {
  if (seq <= peerReadSeq) return "read";
  if (seq <= peerDeliveredSeq) return "delivered";
  return "sent";
}

/** Gelen kutusunda gösterilen son mesaj özeti. */
export interface ConversationLastMessage {
  text: string | null;
  mine: boolean;
  at: string;
}
