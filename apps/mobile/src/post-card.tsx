import { useRouter } from "expo-router";
import { Bookmark, Heart, MessageSquare, Repeat2, Share2 } from "lucide-react-native";
import React, { useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { api, errorMessage, getBaseUrl } from "./api";
import { fmtRelative } from "./format";
import { usePalette, useSession, useToast } from "./state";
import { radius, space } from "./theme";
import type { Post } from "./types";
import { Avatar, Card, Divider, Txt, Touch } from "./ui";

/**
 * Gönderi kartı — sitenin `Post` bileşeninin native karşılığı.
 *
 * Beğeni, yeniden paylaşım ve kaydetme iyimser güncellenir (dokunuş anında yanıt), hata olursa
 * geri alınır. Gövdeye dokunmak gönderi sayfasını açar; orada yanıtlar ve yanıt yazma vardır.
 */
export function PostCard({ post, onOpen }: { post: Post; onOpen?: () => void }) {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { toast } = useToast();

  const [liked, setLiked] = useState(Boolean(post.liked));
  const [likeCount, setLikeCount] = useState(post.likeCount ?? 0);
  const [bookmarked, setBookmarked] = useState(Boolean(post.bookmarked));
  const [reposted, setReposted] = useState(Boolean(post.reposted));
  const [repostCount, setRepostCount] = useState(post.repostCount ?? 0);

  const requireAuth = (): boolean => {
    if (status === "auth") return true;
    router.push("/giris");
    return false;
  };

  const open = () => {
    if (onOpen) onOpen();
    else router.push(`/gonderi/${post.id}`);
  };

  const toggleLike = async () => {
    if (!requireAuth()) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((count) => count + (next ? 1 : -1));
    try {
      await api(`/api/posts/${post.id}/like`, { method: "POST", body: { active: next } });
    } catch (error) {
      setLiked(!next);
      setLikeCount((count) => count + (next ? -1 : 1));
      toast(errorMessage(error));
    }
  };

  const toggleBookmark = async () => {
    if (!requireAuth()) return;
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await api(`/api/posts/${post.id}/bookmark`, { method: "POST", body: { active: next } });
      toast(next ? "Kaydedildi" : "Kayıttan çıkarıldı");
    } catch (error) {
      setBookmarked(!next);
      toast(errorMessage(error));
    }
  };

  const toggleRepost = async () => {
    if (!requireAuth()) return;
    const next = !reposted;
    setReposted(next);
    setRepostCount((count) => count + (next ? 1 : -1));
    try {
      await api(`/api/posts/${post.id}/repost`, { method: "POST", body: { active: next } });
      toast(next ? "Yeniden paylaşıldı" : "Yeniden paylaşım geri alındı");
    } catch (error) {
      setReposted(!next);
      setRepostCount((count) => count + (next ? -1 : 1));
      toast(errorMessage(error));
    }
  };

  const share = async () => {
    const url = `${getBaseUrl()}/topluluk/gonderi/${post.id}`;
    await Share.share({ message: `${post.body}\n\n${url}`, url }).catch(() => undefined);
  };

  const embedded = post.repostOf ?? post.quoteOf ?? null;

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Touch
          onPress={() => post.author.username && router.push(`/profil/${post.author.username}`)}
          scaleOnPress={false}
        >
          <Avatar uri={post.author.image} name={post.author.name} size={36} />
        </Touch>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={13.5} weight="semibold" numberOfLines={1}>
            {post.author.name}
          </Txt>
          <Txt size={11} tone="muted" numberOfLines={1}>
            @{post.author.username ?? "kullanici"} · {fmtRelative(post.createdAt)}
            {post.editedAt ? " · düzenlendi" : ""}
          </Txt>
        </View>
        {post.repostOf ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Repeat2 size={13} color={palette.mutedForeground} />
            <Txt size={10.5} tone="muted">
              yeniden paylaşım
            </Txt>
          </View>
        ) : null}
      </View>

      <Touch onPress={open} scaleOnPress={false}>
        {post.body ? (
          <Txt size={14.5} style={{ lineHeight: 21 }}>
            {post.body}
          </Txt>
        ) : null}
      </Touch>

      {embedded ? (
        <Touch onPress={() => router.push(`/gonderi/${embedded.id}`)}>
          <View
            style={{
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: radius.card,
              padding: space.md,
              gap: 2,
              backgroundColor: palette.muted,
            }}
          >
            <Txt size={11.5} weight="semibold" tone="muted">
              @{embedded.author.username ?? "kullanici"}
            </Txt>
            <Txt size={13} numberOfLines={4} style={{ lineHeight: 19 }}>
              {embedded.body}
            </Txt>
          </View>
        </Touch>
      ) : null}

      <Divider style={{ marginVertical: 2 }} />

      <View style={styles.actions}>
        <Touch onPress={toggleLike} accessibilityLabel="Beğen">
          <View style={styles.action}>
            <Heart
              size={16}
              strokeWidth={2}
              color={liked ? palette.sakura : palette.mutedForeground}
              fill={liked ? palette.sakura : "transparent"}
            />
            <Txt size={12} tone={liked ? "default" : "muted"}>
              {likeCount}
            </Txt>
          </View>
        </Touch>
        <Touch onPress={open} accessibilityLabel="Yanıtlar">
          <View style={styles.action}>
            <MessageSquare size={16} strokeWidth={2} color={palette.mutedForeground} />
            <Txt size={12} tone="muted">
              {post.replyCount}
            </Txt>
          </View>
        </Touch>
        <Touch onPress={toggleRepost} accessibilityLabel="Yeniden paylaş">
          <View style={styles.action}>
            <Repeat2
              size={16}
              strokeWidth={2}
              color={reposted ? palette.success : palette.mutedForeground}
            />
            <Txt size={12} tone={reposted ? "success" : "muted"}>
              {repostCount}
            </Txt>
          </View>
        </Touch>
        <Touch onPress={toggleBookmark} accessibilityLabel="Kaydet">
          <View style={styles.action}>
            <Bookmark
              size={16}
              strokeWidth={2}
              color={bookmarked ? palette.primary : palette.mutedForeground}
              fill={bookmarked ? palette.primary : "transparent"}
            />
          </View>
        </Touch>
        <Touch onPress={() => void share()} accessibilityLabel="Paylaş">
          <View style={styles.action}>
            <Share2 size={16} strokeWidth={2} color={palette.mutedForeground} />
          </View>
        </Touch>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  action: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 32 },
});
