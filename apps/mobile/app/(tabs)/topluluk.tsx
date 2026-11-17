import { useFocusEffect, useRouter } from "expo-router";
import { Bookmark, Heart, MessageSquare, PenLine } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { fmtRelative } from "../../src/format";
import { Page } from "../../src/page";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { space } from "../../src/theme";
import type { Post } from "../../src/types";
import {
  AppSheet,
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  Field,
  SectionHeader,
  Skeleton,
  Txt,
  Touch,
} from "../../src/ui";

/**
 * Topluluk akışı. Gönderi, beğeni ve kaydetme sunucudaki aynı uç noktaları kullanır;
 * beğeni iyimser (optimistic) güncellenir, hata olursa geri alınır.
 */
export default function CommunityScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { toast } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const feed = useRemote<{ posts: Post[]; nextCursor: string | null }>("/api/posts");

  useEffect(() => {
    if (feed.data?.posts) setPosts(feed.data.posts);
  }, [feed.data]);

  useFocusEffect(
    useCallback(() => {
      void feed.reload(true);
    }, [feed]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await feed.reload(true);
    setRefreshing(false);
  }, [feed]);

  const toggleLike = async (post: Post) => {
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    const active = !post.liked;
    setPosts((current) =>
      current.map((entry) =>
        entry.id === post.id
          ? { ...entry, liked: active, likeCount: entry.likeCount + (active ? 1 : -1) }
          : entry,
      ),
    );
    try {
      await api(`/api/posts/${post.id}/like`, { method: "POST", body: { active } });
    } catch (error) {
      setPosts((current) =>
        current.map((entry) =>
          entry.id === post.id
            ? { ...entry, liked: !active, likeCount: entry.likeCount + (active ? -1 : 1) }
            : entry,
        ),
      );
      toast(errorMessage(error));
    }
  };

  const toggleBookmark = async (post: Post) => {
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    const active = !post.bookmarked;
    setPosts((current) =>
      current.map((entry) => (entry.id === post.id ? { ...entry, bookmarked: active } : entry)),
    );
    try {
      await api(`/api/posts/${post.id}/bookmark`, { method: "POST", body: { active } });
      toast(active ? "Kaydedildi" : "Kayıttan çıkarıldı");
    } catch (error) {
      toast(errorMessage(error));
    }
  };

  const submit = async () => {
    if (draft.trim().length < 2) return;
    setSending(true);
    try {
      await api("/api/posts", { method: "POST", body: { body: draft.trim() } });
      setDraft("");
      setComposerOpen(false);
      await feed.reload(true);
      toast("Gönderi paylaşıldı");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Page refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Topluluk
        </Txt>
        <Button
          label="Paylaş"
          icon={<PenLine size={14} color={palette.primaryForeground} />}
          onPress={() => (status === "auth" ? setComposerOpen(true) : router.push("/giris"))}
        />
      </View>

      {feed.loading && posts.length === 0 ? (
        <View style={{ gap: space.md }}>
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} height={120} radius={12} />
          ))}
        </View>
      ) : posts.length === 0 ? (
        <EmptyState
          title="Akış sessiz"
          text="İlk gönderiyi sen paylaş: bir bölüm yorumu, bir öneri, bir soru."
          actionLabel={status === "auth" ? "Gönderi yaz" : "Giriş yap"}
          onAction={() => (status === "auth" ? setComposerOpen(true) : router.push("/giris"))}
        />
      ) : (
        <View style={{ gap: space.md }}>
          {posts.map((post) => (
            <Card key={post.id} style={{ gap: space.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Touch
                  onPress={() => router.push(`/profil/${post.author.username ?? ""}`)}
                  scaleOnPress={false}
                >
                  <Avatar uri={post.author.image} name={post.author.name} size={34} />
                </Touch>
                <View style={{ flex: 1 }}>
                  <Txt size={13.5} weight="semibold" numberOfLines={1}>
                    {post.author.name}
                  </Txt>
                  <Txt size={11} tone="muted">
                    @{post.author.username ?? "kullanici"} · {fmtRelative(post.createdAt)}
                  </Txt>
                </View>
              </View>

              <Txt size={14.5} style={{ lineHeight: 21 }}>
                {post.body}
              </Txt>

              <Divider style={{ marginVertical: 2 }} />

              <View style={{ flexDirection: "row", alignItems: "center", gap: space.xl }}>
                <Touch onPress={() => toggleLike(post)} accessibilityLabel="Beğen">
                  <View style={actionStyle}>
                    <Heart
                      size={16}
                      strokeWidth={2}
                      color={post.liked ? palette.sakura : palette.mutedForeground}
                      fill={post.liked ? palette.sakura : "transparent"}
                    />
                    <Txt size={12} tone={post.liked ? "default" : "muted"}>
                      {post.likeCount}
                    </Txt>
                  </View>
                </Touch>
                <View style={actionStyle}>
                  <MessageSquare size={16} strokeWidth={2} color={palette.mutedForeground} />
                  <Txt size={12} tone="muted">
                    {post.replyCount}
                  </Txt>
                </View>
                <Touch onPress={() => toggleBookmark(post)} accessibilityLabel="Kaydet">
                  <View style={actionStyle}>
                    <Bookmark
                      size={16}
                      strokeWidth={2}
                      color={post.bookmarked ? palette.primary : palette.mutedForeground}
                      fill={post.bookmarked ? palette.primary : "transparent"}
                    />
                  </View>
                </Touch>
              </View>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Nasıl çalışır" hint="Tek akış" />
      <Card>
        <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
          Akış herkese açıktır; gönderiler sunucuda saklanır ve web ile aynı topluluktur. Küfür,
          nefret ve spoiler topluluk kurallarına göre kaldırılır.
        </Txt>
      </Card>

      <AppSheet visible={composerOpen} onClose={() => setComposerOpen(false)} title="Yeni gönderi">
        <View style={{ gap: space.md }}>
          <Field
            label="Ne düşünüyorsun?"
            value={draft}
            onChangeText={setDraft}
            placeholder="Bir bölüm hakkında ne düşündün?"
            multiline
            maxLength={500}
            hint={`${draft.length}/500`}
          />
          <Button label="Paylaş" onPress={submit} loading={sending} disabled={draft.trim().length < 2} full />
        </View>
      </AppSheet>
    </Page>
  );
}

const actionStyle = { flexDirection: "row" as const, alignItems: "center" as const, gap: 5, minHeight: 32 };
