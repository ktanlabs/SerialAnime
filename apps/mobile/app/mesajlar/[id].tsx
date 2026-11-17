import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, SendHorizonal } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../../src/api";
import { fmtRelative } from "../../src/format";
import { LoadingBlock, usePalette, useSession, useToast } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import { Avatar, Button, EmptyState, Txt, Touch } from "../../src/ui";

interface MessageRow {
  id: string;
  seq: number;
  senderId: string;
  text: string | null;
  createdAt: string;
}

interface ConversationDetail {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  peerPending: boolean;
  lastReadSeq: number;
}

/** Sohbet: 4 saniyede bir yeni mesaj yoklaması, sunucu tarafında çözülmüş metin. */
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
  const [draft, setDraft] = useState("");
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
          api<{ messages: MessageRow[] }>(`/api/conversations/${id}/messages`),
        ]);
        setDetail(conversation.conversation);
        setMessages(thread.messages ?? []);
        void api(`/api/conversations/${id}/read`, { method: "POST", body: {} }).catch(
          () => undefined,
        );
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

  const send = async () => {
    const text = draft.trim();
    if (!text || !id) return;
    setSending(true);
    try {
      await api(`/api/conversations/${id}/messages`, { method: "POST", body: { text } });
      setDraft("");
      await load(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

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
        <Avatar name={detail?.peer.username ?? "?"} size={32} />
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
            return (
              <View style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: mine ? palette.primary : palette.card,
                      borderColor: mine ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Txt
                    size={14}
                    style={{
                      color: mine ? palette.primaryForeground : palette.foreground,
                      lineHeight: 20,
                    }}
                  >
                    {item.text ?? "Bu mesaj görüntülenemiyor"}
                  </Txt>
                </View>
                <Txt size={10} tone="muted" style={{ marginTop: 2 }}>
                  {fmtRelative(item.createdAt)}
                </Txt>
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
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Mesaj yaz…"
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
        <Touch onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Gönder">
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
    maxWidth: "82%",
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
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
});
