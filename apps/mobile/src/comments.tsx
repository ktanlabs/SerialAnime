import { useRouter } from "expo-router";
import { EyeOff, Heart, MessageSquare, Send } from "lucide-react-native";
import React, { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { api, errorMessage, mediaUrl } from "./api";
import { fmtRelative } from "./format";
import { usePalette, useRemote, useSession, useToast } from "./state";
import { radius, space } from "./theme";
import type { CommentNode } from "./types";
import { Avatar, Card, Divider, Txt, Touch } from "./ui";

/**
 * Yorumlar — sitenin anime/bölüm yorumlarının native karşılığı.
 *
 * Uç nokta web ile aynıdır (`/api/comments`): sunucu yanıtları ağaç olarak döner, spoiler gizlenir,
 * beğeni iyimser güncellenir. Giriş yapmamış kullanıcı okuyabilir, yazmak için giriş yapar.
 */
export function CommentsSection({ animeId }: { animeId: number }) {
  const router = useRouter();
  const palette = usePalette();
  const { status, user } = useSession();
  const { toast } = useToast();

  const [draft, setDraft] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<CommentNode | null>(null);

  const remote = useRemote<{ comments: CommentNode[]; signedIn: boolean }>(
    `/api/comments?animeId=${animeId}`,
  );
  const reload = remote.reload;

  const submit = async () => {
    if (draft.trim().length < 2) return;
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    setSending(true);
    try {
      await api("/api/comments", {
        method: "POST",
        body: {
          animeId,
          body: draft.trim(),
          isSpoiler: spoiler,
          parentId: replyTo?.id ?? null,
        },
      });
      setDraft("");
      setSpoiler(false);
      setReplyTo(null);
      await reload(true);
      toast("Yorumun paylaşıldı");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const like = async (comment: CommentNode) => {
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    try {
      await api("/api/comments/like", {
        method: comment.likedByMe ? "DELETE" : "POST",
        body: { id: comment.id },
      });
      await reload(true);
    } catch (error) {
      toast(errorMessage(error));
    }
  };

  const comments = remote.data?.comments ?? [];

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <MessageSquare size={16} color={palette.mutedForeground} />
        <Txt size={16} weight="semibold" style={{ flex: 1 }}>
          Yorumlar
        </Txt>
        <Txt size={11.5} tone="muted">
          {comments.length} yorum
        </Txt>
      </View>

      <Card style={{ gap: space.sm }}>
        {replyTo ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Txt size={11.5} tone="muted" style={{ flex: 1 }} numberOfLines={1}>
              @{replyTo.author?.username ?? "kullanici"} kişisine yanıt
            </Txt>
            <Touch onPress={() => setReplyTo(null)} hitSlop={8}>
              <Txt size={11.5} weight="semibold" tone="primary">
                vazgeç
              </Txt>
            </Touch>
          </View>
        ) : null}
        <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-start" }}>
          <Avatar uri={user?.image ?? null} name={user?.name ?? "?"} size={30} />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onFocus={() => {
              if (status !== "auth") router.push("/giris");
            }}
            placeholder={
              status === "auth" ? "Bu anime hakkında ne düşünüyorsun?" : "Yorum yazmak için giriş yap"
            }
            placeholderTextColor={palette.mutedForeground}
            multiline
            maxLength={1000}
            textAlignVertical="top"
            style={{
              flex: 1,
              minHeight: 64,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: radius.field,
              paddingHorizontal: space.md,
              paddingVertical: space.sm,
              color: palette.foreground,
              fontSize: 13.5,
              lineHeight: 20,
              backgroundColor: palette.background,
            }}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Touch onPress={() => setSpoiler((value) => !value)} accessibilityLabel="Spoiler">
            <View
              style={[
                styles.spoilerChip,
                {
                  borderColor: spoiler ? palette.destructive : palette.border,
                  backgroundColor: spoiler ? palette.card : "transparent",
                },
              ]}
            >
              <EyeOff size={12} color={spoiler ? palette.destructive : palette.mutedForeground} />
              <Txt size={11} weight="medium" tone={spoiler ? "danger" : "muted"}>
                Spoiler
              </Txt>
            </View>
          </Touch>
          <View style={{ flex: 1 }} />
          <Txt size={10.5} tone="muted">
            {draft.length}/1000
          </Txt>
          <Touch onPress={() => void submit()} disabled={sending || draft.trim().length < 2}>
            <View
              style={[
                styles.sendButton,
                {
                  backgroundColor: draft.trim().length < 2 ? palette.muted : palette.primary,
                },
              ]}
            >
              <Send size={13} color={palette.primaryForeground} />
              <Txt size={12} weight="semibold" style={{ color: palette.primaryForeground }}>
                Gönder
              </Txt>
            </View>
          </Touch>
        </View>
      </Card>

      {remote.loading && comments.length === 0 ? (
        <Txt size={12.5} tone="muted">
          Yorumlar yükleniyor…
        </Txt>
      ) : comments.length === 0 ? (
        <Txt size={12.5} tone="muted">
          Henüz yorum yok. İlk yorumu sen yaz.
        </Txt>
      ) : (
        <View style={{ gap: space.md }}>
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              onLike={like}
              onReply={setReplyTo}
              onOpenProfile={(username) => router.push(`/profil/${username}`)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function CommentItem({
  comment,
  onLike,
  onReply,
  onOpenProfile,
  depth = 0,
}: {
  comment: CommentNode;
  onLike: (comment: CommentNode) => void;
  onReply: (comment: CommentNode) => void;
  onOpenProfile: (username: string) => void;
  depth?: number;
}) {
  const palette = usePalette();
  const [revealed, setRevealed] = useState(false);
  const hidden = comment.isSpoiler && !revealed;

  return (
    <View style={{ gap: space.sm, paddingLeft: Math.min(depth, 3) * space.md }}>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Touch
          onPress={() => comment.author?.username && onOpenProfile(comment.author.username)}
          scaleOnPress={false}
        >
          <Avatar
            uri={comment.author?.image ? mediaUrl(comment.author.image) : null}
            name={comment.author?.username ?? "?"}
            size={30}
          />
        </Touch>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt size={12} weight="semibold" numberOfLines={1}>
            @{comment.author?.username ?? "kullanici"} · {fmtRelative(comment.createdAt)}
          </Txt>
          {comment.deleted ? (
            <Txt size={12.5} tone="muted">
              Bu yorum silindi.
            </Txt>
          ) : hidden ? (
            <Touch onPress={() => setRevealed(true)}>
              <View
                style={[
                  styles.spoilerBox,
                  { borderColor: palette.border, backgroundColor: palette.muted },
                ]}
              >
                <EyeOff size={12} color={palette.mutedForeground} />
                <Txt size={11.5} tone="muted">
                  Spoiler — göstermek için dokun
                </Txt>
              </View>
            </Touch>
          ) : (
            <Txt size={13.5} style={{ lineHeight: 20 }}>
              {comment.body}
            </Txt>
          )}
          {!comment.deleted ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, marginTop: 2 }}>
              <Touch onPress={() => onLike(comment)} accessibilityLabel="Beğen">
                <View style={styles.smallAction}>
                  <Heart
                    size={13}
                    strokeWidth={2}
                    color={comment.likedByMe ? palette.sakura : palette.mutedForeground}
                    fill={comment.likedByMe ? palette.sakura : "transparent"}
                  />
                  <Txt size={11} tone={comment.likedByMe ? "default" : "muted"}>
                    {comment.likeCount}
                  </Txt>
                </View>
              </Touch>
              <Touch onPress={() => onReply(comment)} accessibilityLabel="Yanıtla">
                <Txt size={11} weight="medium" tone="muted">
                  Yanıtla
                </Txt>
              </Touch>
            </View>
          ) : null}
        </View>
      </View>

      {(comment.replies ?? []).map((reply) => (
        <CommentItem
          key={reply.id}
          comment={reply}
          onLike={onLike}
          onReply={onReply}
          onOpenProfile={onOpenProfile}
          depth={depth + 1}
        />
      ))}
      {depth === 0 ? <Divider style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  spoilerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 30,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  sendButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
  },
  spoilerBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  smallAction: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 26 },
});
