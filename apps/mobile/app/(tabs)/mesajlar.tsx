import { useFocusEffect, useRouter } from "expo-router";
import { MessageSquarePlus } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { fmtRelative } from "../../src/format";
import { AppHeader } from "../../src/header";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { radius, space } from "../../src/theme";
import {
  AppSheet,
  Avatar,
  Button,
  EmptyState,
  Field,
  Skeleton,
  Txt,
  Touch,
} from "../../src/ui";

interface ConversationItem {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
  lastMessage: { text: string | null; mine: boolean; at: string } | null;
}

/** Gelen kutusu. Mesajlar sunucuda şifreli saklanır; istemci anahtar üretmez. */
export default function MessagesScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const inbox = useRemote<{ conversations: ConversationItem[] }>(
    status === "auth" ? "/api/conversations" : null,
  );

  useFocusEffect(
    useCallback(() => {
      if (status === "auth") void inbox.reload(true);
    }, [inbox, status]),
  );

  const startConversation = async () => {
    if (!username.trim()) return;
    setBusy(true);
    try {
      const result = await api<{ conversation: { id: string } }>("/api/conversations", {
        method: "POST",
        body: { username: username.trim().replace(/^@/, "") },
      });
      setSheetOpen(false);
      setUsername("");
      router.push(`/mesajlar/${result.conversation.id}`);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const conversations = inbox.data?.conversations ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <AppHeader
        title="Mesajlar"
        subtitle="Özel sohbetler"
        right={
          <Touch onPress={() => setSheetOpen(true)} accessibilityLabel="Yeni konuşma">
            <View style={styles.iconButton}>
              <MessageSquarePlus size={19} color={palette.primary} />
            </View>
          </Touch>
        }
      />

      {status !== "auth" ? (
        <EmptyState
          title="Giriş yapmalısın"
          text="Mesajlaşma hesabına bağlıdır."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
      ) : inbox.loading && conversations.length === 0 ? (
        <View style={{ padding: space.lg, gap: space.md }}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} height={62} radius={radius.card} />
          ))}
        </View>
      ) : conversations.length === 0 ? (
        <EmptyState
          title="Henüz mesaj yok"
          text="Bir kullanıcı adı yazarak konuşma başlat. Karşı taraf kabul edince yazışma açılır."
          actionLabel="Konuşma başlat"
          onAction={() => setSheetOpen(true)}
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await inbox.reload(true);
            setRefreshing(false);
          }}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: space.xxxl }}
          renderItem={({ item }) => (
            <Touch onPress={() => router.push(`/mesajlar/${item.id}`)} scaleOnPress={false}>
              <View
                style={[
                  styles.row,
                  {
                    borderColor: item.unread > 0 ? palette.primary : palette.border,
                    backgroundColor: palette.card,
                  },
                ]}
              >
                <Avatar name={item.peer.username ?? "?"} uri={item.peer.image} size={38} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={13.5} weight="semibold">
                    @{item.peer.username ?? "kullanici"}
                  </Txt>
                  <Txt size={11.5} tone="muted" numberOfLines={1}>
                    {item.isRequest
                      ? "Mesaj isteği · kabul edilmeyi bekliyor"
                      : item.lastMessage
                        ? `${item.lastMessage.mine ? "Sen: " : ""}${
                            item.lastMessage.text ?? "Bu mesaj görüntülenemiyor."
                          }`
                        : fmtRelative(item.lastAt)}
                  </Txt>
                </View>
                {item.unread > 0 ? (
                  <View style={[styles.badge, { backgroundColor: palette.primary }]}>
                    <Txt size={10.5} weight="bold" style={{ color: palette.primaryForeground }}>
                      {item.unread}
                    </Txt>
                  </View>
                ) : null}
              </View>
            </Touch>
          )}
        />
      )}

      <AppSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Yeni konuşma">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Field
            label="Kullanıcı adı"
            value={username}
            onChangeText={setUsername}
            placeholder="eren_ktn"
            onSubmit={startConversation}
          />
          <Button
            label="Konuşma başlat"
            onPress={startConversation}
            loading={busy}
            disabled={!username.trim()}
            full
          />
        </View>
      </AppSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.lg,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.md,
    minHeight: 64,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
});
