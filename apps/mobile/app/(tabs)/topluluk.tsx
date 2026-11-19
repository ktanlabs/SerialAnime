import { useFocusEffect, useRouter } from "expo-router";
import { Bookmark, PenLine, TrendingUp } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { api, errorMessage } from "../../src/api";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { PostCard } from "../../src/post-card";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { radius, space } from "../../src/theme";
import type { Post, Trend } from "../../src/types";
import {
  AppSheet,
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Skeleton,
  Txt,
  Touch,
} from "../../src/ui";

interface CommunityResponse {
  posts: Post[];
  nextCursor: string | null;
  trends: Trend[];
  bookmarks: Post[];
}

/** Web'deki akış sekmeleriyle aynı kimlikler; sunucu `sort` parametresini anlar. */
const SORTS = [
  { id: "for-you", label: "Sana göre" },
  { id: "latest", label: "Son" },
  { id: "trending", label: "Trend" },
] as const;

type FeedSort = (typeof SORTS)[number]["id"];

/**
 * Topluluk — sitenin `topluluk` sayfasının native karşılığı.
 *
 * Aynı akış (`listTimeline`), aynı gündem etiketleri (`listTrends`) ve aynı kaydedilenler.
 * Gönderi paylaşma, beğeni, yeniden paylaşım, kaydetme ve yanıt yazma web ile aynı uç noktalara
 * gider; görünüm site diliyle aynıdır (tek çizgi, gölge yok).
 */
export default function CommunityScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status, user } = useSession();
  const { toast } = useToast();

  const [view, setView] = useState<"feed" | "saved">("feed");
  const [sort, setSort] = useState<FeedSort>("latest");
  const [tag, setTag] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const remote = useRemote<CommunityResponse>(`/api/app/community?sort=${sort}`);

  const reload = remote.reload;
  useFocusEffect(
    useCallback(() => {
      void reload(true);
    }, [reload]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const posts = view === "saved" ? (remote.data?.bookmarks ?? []) : (remote.data?.posts ?? []);

  const visible = useMemo(() => {
    if (!tag) return posts;
    return posts.filter((post) =>
      post.body.toLocaleLowerCase("tr").includes(`#${tag.toLocaleLowerCase("tr")}`),
    );
  }, [posts, tag]);

  const submit = async () => {
    if (draft.trim().length < 2) return;
    setSending(true);
    try {
      await api("/api/posts", { method: "POST", body: { body: draft.trim() } });
      setDraft("");
      setComposerOpen(false);
      await remote.reload(true);
      toast("Gönderi paylaşıldı");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Page
      header={<AppHeader title="Topluluk" subtitle="Akış, gündem ve yorumlar" />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Txt weight="bold" size={26} style={{ letterSpacing: -0.8, flex: 1 }}>
            Akış
          </Txt>
          <Touch
            onPress={() => setView(view === "saved" ? "feed" : "saved")}
            accessibilityLabel="Kaydedilenler"
          >
            <View
              style={[
                styles.savedButton,
                {
                  borderColor: view === "saved" ? palette.primary : palette.border,
                  backgroundColor: view === "saved" ? palette.accent : "transparent",
                },
              ]}
            >
              <Bookmark
                size={14}
                color={view === "saved" ? palette.primary : palette.mutedForeground}
                fill={view === "saved" ? palette.primary : "transparent"}
              />
              <Txt size={12} weight="medium">
                Kaydedilenler
              </Txt>
            </View>
          </Touch>
        </View>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Herkese açık: gündem, yorumlar ve alıntılar. Gönderi paylaşmak için giriş yeterli.
        </Txt>
      </View>

      {/* Akış sıralaması — kaydedilenlerde uygulanmaz */}
      {view === "feed" ? (
        <View
          accessibilityRole="tablist"
          style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}
        >
          {SORTS.map((tab) => (
            <Chip
              key={tab.id}
              label={tab.label}
              active={sort === tab.id}
              onPress={() => setSort(tab.id)}
            />
          ))}
        </View>
      ) : null}

      {/* Gönderi yazma */}
      <Touch
        onPress={() => {
          if (status !== "auth") {
            router.push("/giris");
            return;
          }
          setComposerOpen(true);
        }}
        scaleOnPress={false}
      >
        <Card padded={false}>
          <View style={styles.composer}>
            <Avatar uri={user?.image ?? null} name={user?.name ?? "?"} size={34} />
            <Txt size={13.5} tone="muted" style={{ flex: 1 }}>
              Ne düşünüyorsun? Bir bölüm yorumu, bir öneri, bir soru…
            </Txt>
            <PenLine size={16} color={palette.primary} />
          </View>
        </Card>
      </Touch>

      {/* Gündem */}
      {(remote.data?.trends ?? []).length > 0 ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <TrendingUp size={14} color={palette.mutedForeground} />
            <Txt size={12} weight="semibold" tone="muted">
              GÜNDEM
            </Txt>
            {tag ? (
              <Touch onPress={() => setTag(null)} hitSlop={8}>
                <Txt size={11.5} weight="medium" tone="primary">
                  temizle
                </Txt>
              </Touch>
            ) : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm }}
          >
            {(remote.data?.trends ?? []).map((trend) => (
              <Chip
                key={trend.tag}
                label={`#${trend.tag} · ${trend.count}`}
                active={tag === trend.tag}
                onPress={() => setTag(tag === trend.tag ? null : trend.tag)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {remote.loading && posts.length === 0 ? (
        <View style={{ gap: space.md }}>
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} height={132} radius={radius.card} />
          ))}
        </View>
      ) : view === "saved" && status !== "auth" ? (
        <EmptyState
          title="Kaydedilenler için giriş yap"
          text="Beğendiğin gönderileri kaydet, sonra buradan oku."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title={view === "saved" ? "Kaydedilmiş gönderi yok" : tag ? `#${tag} için gönderi yok` : "Akış sessiz"}
          text={
            view === "saved"
              ? "Bir gönderiyi kaydettiğinde burada toplanır."
              : tag
                ? "Bu etikette henüz gönderi yok. İlkini sen yaz."
                : "İlk gönderiyi sen paylaş: bir bölüm yorumu, bir öneri, bir soru."
          }
          actionLabel={view === "feed" ? (status === "auth" ? "Gönderi yaz" : "Giriş yap") : undefined}
          onAction={() =>
            view === "feed" ? (status === "auth" ? setComposerOpen(true) : router.push("/giris")) : undefined
          }
        />
      ) : (
        <View style={{ gap: space.md }}>
          {visible.map((post) => (
            <PostCard key={post.id} post={post} onOpen={() => router.push(`/gonderi/${post.id}`)} />
          ))}
        </View>
      )}

      <AppSheet visible={composerOpen} onClose={() => setComposerOpen(false)} title="Yeni gönderi">
        <View style={{ gap: space.md }}>
          <Field
            label="Ne düşünüyorsun?"
            value={draft}
            onChangeText={setDraft}
            placeholder="Bir bölüm hakkında ne düşündün?"
            multiline
            maxLength={500}
            hint={`${draft.length}/500 · en fazla iki #etiket`}
          />
          <Button
            label="Paylaş"
            onPress={submit}
            loading={sending}
            disabled={draft.trim().length < 2}
            full
          />
        </View>
      </AppSheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  savedButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
    borderWidth: 1,
  },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    minHeight: 62,
  },
});
