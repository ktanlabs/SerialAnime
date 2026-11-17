import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { MessageSquare } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { PostCard } from "../../src/post-card";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { space } from "../../src/theme";
import type { Post } from "../../src/types";
import { Avatar, Button, Card, EmptyState, Skeleton, Txt } from "../../src/ui";

/**
 * Gönderi sayfası — sitenin `/topluluk/gonderi/[id]` karşılığı: gönderi, yanıtlar ve yanıt yazma.
 * Yanıtlar aynı `PostDto` biçiminde gelir; kart bileşeni paylaşılır.
 */
export default function PostScreen() {
  const router = useRouter();
  const palette = usePalette();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? "");
  const { status, user } = useSession();
  const { toast } = useToast();

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const post = useRemote<{ post: Post }>(id ? `/api/posts/${id}` : null);
  const replies = useRemote<{ replies: Post[] }>(id ? `/api/posts/${id}/replies` : null);

  const reloadPost = post.reload;
  const reloadReplies = replies.reload;
  useFocusEffect(
    useCallback(() => {
      void reloadPost(true);
      void reloadReplies(true);
    }, [reloadPost, reloadReplies]),
  );

  const submit = async () => {
    if (draft.trim().length < 2) return;
    setSending(true);
    try {
      await api("/api/posts", { method: "POST", body: { body: draft.trim(), parentId: id } });
      setDraft("");
      await Promise.all([post.reload(true), replies.reload(true)]);
      toast("Yanıt gönderildi");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Page header={<AppHeader title="Gönderi" back subtitle="Yanıtlar ve alıntılar" />}>
      {post.loading && !post.data ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={150} />
          <Skeleton height={90} />
        </View>
      ) : post.error || !post.data ? (
        <EmptyState
          title="Gönderi açılamadı"
          text={post.error ?? "Gönderi silinmiş ya da erişilemiyor."}
          actionLabel="Topluluğa dön"
          onAction={() => router.replace("/topluluk")}
        />
      ) : (
        <>
          <PostCard post={post.data.post} onOpen={() => undefined} />

          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Avatar uri={user?.image ?? null} name={user?.name ?? "?"} size={30} />
              <Txt size={12.5} weight="semibold" style={{ flex: 1 }}>
                {status === "auth" ? "Yanıt yaz" : "Yanıtlamak için giriş yap"}
              </Txt>
              <MessageSquare size={14} color={palette.mutedForeground} />
            </View>
            {status === "auth" ? (
              <>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Bu gönderiye yanıtın…"
                  placeholderTextColor={palette.mutedForeground}
                  multiline
                  maxLength={500}
                  textAlignVertical="top"
                  style={{
                    minHeight: 92,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 8,
                    padding: space.md,
                    color: palette.foreground,
                    fontSize: 14,
                    lineHeight: 20,
                    backgroundColor: palette.background,
                  }}
                />
                <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
                  <Button
                    label="Yanıtı gönder"
                    onPress={submit}
                    loading={sending}
                    disabled={draft.trim().length < 2}
                    style={{ flex: 1 }}
                  />
                  <Txt size={11} tone="muted">
                    {draft.length}/500
                  </Txt>
                </View>
              </>
            ) : (
              <Button label="Giriş yap" onPress={() => router.push("/giris")} />
            )}
          </Card>

          <View style={{ gap: space.sm }}>
            <Txt size={14} weight="semibold">
              Yanıtlar
            </Txt>
            {replies.loading && (replies.data?.replies ?? []).length === 0 ? (
              <Skeleton height={80} />
            ) : (replies.data?.replies ?? []).length === 0 ? (
              <Txt size={12.5} tone="muted">
                Henüz yanıt yok. İlk yanıtı sen yaz.
              </Txt>
            ) : (
              (replies.data?.replies ?? []).map((reply) => (
                <PostCard
                  key={reply.id}
                  post={reply}
                  onOpen={() => router.push(`/gonderi/${reply.id}`)}
                />
              ))
            )}
          </View>
        </>
      )}
    </Page>
  );
}
