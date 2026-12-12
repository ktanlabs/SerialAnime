import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Pencil, Reply, SendHorizonal, Trash2 } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../../src/api";
import { fmtRelative } from "../../src/format";
import { LoadingBlock, usePalette, useSession, useToast } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import { AppSheet, Avatar, Button, EmptyState, Txt, Touch } from "../../src/ui";

interface ReplyPreview {
  id: string;
  senderId: string;
  text: string | null;
}

interface Reaction {
  emoji: string;
  count: number;
  mine: boolean;
}

interface MessageRow {
  id: string;
  seq: number;
  senderId: string;
  text: string | null;
  createdAt: string;
  editedAt: string | null;
  replyTo: ReplyPreview | null;
  reactions: Reaction[];
}

interface Receipts {
  peerLastDeliveredSeq: number;
  peerLastReadSeq: number;
}

interface ConversationDetail {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
  isRequest: boolean;
  peerPending: boolean;
  lastReadSeq: number;
}

/** Sunucudaki tepki listesiyle aynı (packages/shared/src/messaging.ts). */
const REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "🔥"];
const EMPTY_RECEIPTS: Receipts = { peerLastDeliveredSeq: 0, peerLastReadSeq: 0 };

/**
 * Sohbet: 4 saniyede bir yeni mesaj yoklaması, sunucu tarafında çözülmüş metin.
 * Faz 11: uzun basınca yanıtla/düzenle/sil + tepkiler, baloncuk altında tepki rozetleri,
 * kendi mesajlarımızda teslim/okundu tikleri.
 */
export default function ConversationScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const { toast } = useToast();

  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [receipts, setReceipts] = useState<Receipts>(EMPTY_RECEIPTS);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<MessageRow | null>(null);
  const [editing, setEditing] = useState<MessageRow | null>(null);
  const [active, setActive] = useState<MessageRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<MessageRow>>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!id) return;
      if (!quiet) setLoading(true);
      try {
        const [conversation, thread] = await Promise.all([
          api<{ conversation: ConversationDetail }>(`/api/conversations/${id}`),
          api<{ messages: MessageRow[]; receipts?: Receipts }>(
            `/api/conversations/${id}/messages`,
          ),
        ]);
        setDetail(conversation.conversation);
        setMessages(thread.messages ?? []);
        setReceipts(thread.receipts ?? EMPTY_RECEIPTS);
        const last = thread.messages?.reduce((max, item) => Math.max(max, item.seq), 0) ?? 0;
        if (last > 0) {
          void api(`/api/conversations/${id}/delivered`, {
            method: "POST",
            body: { seq: last },
          }).catch(() => undefined);
          void api(`/api/conversations/${id}/read`, {
            method: "POST",
            body: { seq: last },
          }).catch(() => undefined);
        }
      } catch (error) {
        if (!quiet) toast(errorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [id, toast],
  );

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(true), 4000);
    return () => clearInterval(timer);
  }, [load]);

  const clearComposer = () => {
    setDraft("");
    setReplyTo(null);
    setEditing(null);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || !id) return;
    setSending(true);
    try {
      if (editing) {
        await api(`/api/conversations/${id}/messages/${editing.id}`, {
          method: "PATCH",
          body: { text },
        });
      } else {
        await api(`/api/conversations/${id}/messages`, {
          method: "POST",
          body: { text, replyToId: replyTo?.id },
        });
      }
      clearComposer();
      await load(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const react = async (message: MessageRow, emoji: string) => {
    if (!id) return;
    try {
      const result = await api<{ reactions: Reaction[] }>(
        `/api/conversations/${id}/messages/${message.id}/reactions`,
        { method: "POST", body: { emoji } },
      );
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, reactions: result.reactions } : item,
        ),
      );
    } catch (error) {
      toast(errorMessage(error));
    }
  };

  const remove = (message: MessageRow) => {
    Alert.alert("Mesajı sil?", "Mesaj karşı tarafta da görünmez olur.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await api(`/api/conversations/${id}/messages/${message.id}`, { method: "DELETE" });
              setMessages((current) => current.filter((item) => item.id !== message.id));
              if (editing?.id === message.id) clearComposer();
              if (replyTo?.id === message.id) setReplyTo(null);
            } catch (error) {
              toast(errorMessage(error));
            }
          })();
        },
      },
    ]);
  };

  const composerTarget = editing ?? replyTo;
  const peerName = detail?.peer.username ?? "kullanici";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: palette.background }}
    >
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Touch onPress={() => router.back()} accessibilityLabel="Geri">
          <View style={styles.iconButton}>
            <ArrowLeft size={18} color={palette.foreground} />
          </View>
        </Touch>
        <Avatar name={detail?.peer.username ?? "?"} uri={detail?.peer.image} size={32} />
        <View style={{ flex: 1 }}>
          <Txt size={14} weight="semibold" numberOfLines={1}>
            @{detail?.peer.username ?? "kullanici"}
          </Txt>
          {detail?.isRequest ? (
            <Txt size={11} tone="muted">
              Mesaj isteği
            </Txt>
          ) : null}
        </View>
      </View>

      {loading && messages.length === 0 ? (
        <LoadingBlock label="Mesajlar yükleniyor" />
      ) : messages.length === 0 ? (
        <EmptyState
          title="Sohbet boş"
          text={
            detail?.peerPending
              ? "Karşı taraf isteği kabul edince yazışma başlar."
              : "İlk mesajı sen yaz. Selam vermek iyi bir başlangıç."
          }
        />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: space.xl }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.senderId === user?.id;
            const foreground = mine ? palette.primaryForeground : palette.foreground;
            const quotedName = item.replyTo?.senderId === user?.id ? "Sen" : `@${peerName}`;
            const read = item.seq <= receipts.peerLastReadSeq;
            const delivered = item.seq <= receipts.peerLastDeliveredSeq;
            return (
              <View style={{ alignItems: mine ? "flex-end" : "flex-start", maxWidth: "86%" }}>
                <Touch
                  onLongPress={() => setActive(item)}
                  onPress={() => setActive(item)}
                  scaleOnPress={false}
                  accessibilityLabel="Mesaj eylemleri"
                >
                  <View
                    style={[
                      styles.bubble,
                      {
                        backgroundColor: mine ? palette.primary : palette.card,
                        borderColor: mine ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    {item.replyTo ? (
                      <View
                        style={[
                          styles.quote,
                          {
                            borderLeftColor: mine
                              ? palette.primaryForeground
                              : palette.primary,
                            backgroundColor: mine ? "rgba(255,255,255,0.16)" : palette.muted,
                          },
                        ]}
                      >
                        <Txt
                          size={10.5}
                          weight="semibold"
                          style={{ color: foreground }}
                          numberOfLines={1}
                        >
                          {quotedName}
                        </Txt>
                        <Txt size={10.5} style={{ color: foreground, opacity: 0.8 }} numberOfLines={2}>
                          {item.replyTo.text ?? "Bu mesaj görüntülenemiyor."}
                        </Txt>
                      </View>
                    ) : null}

                    <Txt size={14} style={{ color: foreground, lineHeight: 20 }}>
                      {item.text ?? "Bu mesaj görüntülenemiyor"}
                    </Txt>

                    <View style={styles.metaRow}>
                      {item.editedAt ? (
                        <Text
                          style={[
                            styles.meta,
                            { color: foreground, opacity: 0.7, fontFamily: font.regular },
                          ]}
                        >
                          düzenlendi
                        </Text>
                      ) : null}
                      <Text
                        style={[
                          styles.meta,
                          { color: foreground, opacity: 0.7, fontFamily: font.regular },
                        ]}
                      >
                        {fmtRelative(item.createdAt)}
                      </Text>
                      {mine ? (
                        <Text
                          style={[
                            styles.meta,
                            {
                              color: foreground,
                              opacity: read ? 1 : 0.6,
                              fontFamily: font.semibold,
                            },
                          ]}
                        >
                          {delivered || read ? "✓✓" : "✓"}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Touch>

                {item.reactions.length > 0 ? (
                  <View style={styles.reactionRow}>
                    {item.reactions.map((reaction) => (
                      <Touch
                        key={reaction.emoji}
                        onPress={() => void react(item, reaction.emoji)}
                        accessibilityLabel={`${reaction.emoji} tepkisi`}
                      >
                        <View
                          style={[
                            styles.reactionChip,
                            {
                              backgroundColor: palette.card,
                              borderColor: reaction.mine ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 12 }}>{reaction.emoji}</Text>
                          <Txt size={10.5} tone={reaction.mine ? "primary" : "muted"} weight="semibold">
                            {reaction.count}
                          </Txt>
                        </View>
                      </Touch>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}

      <View
        style={[
          styles.composer,
          { paddingBottom: Math.max(insets.bottom, space.sm), borderTopColor: palette.border },
        ]}
      >
        {composerTarget ? (
          <View
            style={[
              styles.composerBanner,
              { backgroundColor: palette.muted, borderLeftColor: palette.primary },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Txt size={11} weight="semibold" tone="primary">
                {editing ? "Mesajı düzenliyorsun" : "Yanıtlanıyor"}
              </Txt>
              <Txt size={11} tone="muted" numberOfLines={1}>
                {composerTarget.text ?? "Bu mesaj görüntülenemiyor."}
              </Txt>
            </View>
            <Touch onPress={clearComposer} accessibilityLabel="İptal" hitSlop={8}>
              <Txt size={11} tone="muted">
                İptal
              </Txt>
            </Touch>
          </View>
        ) : null}

        <View style={styles.composerRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={editing ? "Mesajı düzenle…" : "Mesaj yaz…"}
            placeholderTextColor={palette.mutedForeground}
            multiline
            maxLength={2000}
            style={[
              styles.input,
              {
                color: palette.foreground,
                borderColor: palette.border,
                backgroundColor: palette.card,
                fontFamily: font.regular,
              },
            ]}
          />
          <Touch
            onPress={send}
            disabled={!draft.trim() || sending}
            accessibilityLabel={editing ? "Düzenlemeyi kaydet" : "Gönder"}
          >
            <View
              style={[
                styles.sendButton,
                { backgroundColor: draft.trim() ? palette.primary : palette.muted },
              ]}
            >
              <SendHorizonal
                size={18}
                color={draft.trim() ? palette.primaryForeground : palette.mutedForeground}
              />
            </View>
          </Touch>
        </View>
      </View>

      <AppSheet
        visible={active !== null}
        onClose={() => setActive(null)}
        title="Mesaj eylemleri"
      >
        {active ? (
          <View style={{ gap: space.md, paddingHorizontal: space.lg }}>
            <Txt size={12.5} tone="muted" numberOfLines={3}>
              {active.text ?? "Bu mesaj görüntülenemiyor."}
            </Txt>

            <View style={styles.sheetReactions}>
              {REACTIONS.map((emoji) => {
                const reaction = active.reactions.find((item) => item.emoji === emoji);
                return (
                  <Touch
                    key={emoji}
                    onPress={() => {
                      setActive(null);
                      void react(active, emoji);
                    }}
                    accessibilityLabel={`${emoji} tepkisi bırak`}
                  >
                    <View
                      style={[
                        styles.sheetReaction,
                        {
                          backgroundColor: reaction?.mine ? palette.accent : palette.card,
                          borderColor: reaction?.mine ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 19 }}>{emoji}</Text>
                    </View>
                  </Touch>
                );
              })}
            </View>

            <Button
              label="Yanıtla"
              variant="outline"
              full
              icon={<Reply size={15} color={palette.foreground} />}
              onPress={() => {
                setEditing(null);
                setReplyTo(active);
                setActive(null);
              }}
            />
            {active.senderId === user?.id && active.text !== null ? (
              <Button
                label="Düzenle"
                variant="outline"
                full
                icon={<Pencil size={15} color={palette.foreground} />}
                onPress={() => {
                  setReplyTo(null);
                  setEditing(active);
                  setDraft(active.text ?? "");
                  setActive(null);
                }}
              />
            ) : null}
            {active.senderId === user?.id ? (
              <Button
                label="Sil"
                variant="danger"
                full
                icon={<Trash2 size={15} color={palette.destructive} />}
                onPress={() => {
                  const target = active;
                  setActive(null);
                  remove(target);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </AppSheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  bubble: {
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  quote: {
    borderLeftWidth: 2,
    borderRadius: 6,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    marginBottom: 5,
    gap: 1,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    marginTop: 2,
  },
  meta: {
    fontSize: 9.5,
  },
  reactionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 3,
  },
  reactionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  composer: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  composerBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderLeftWidth: 2,
    borderRadius: 6,
    paddingHorizontal: space.sm,
    paddingVertical: 5,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: space.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetReactions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.xs,
  },
  sheetReaction: {
    width: 46,
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
