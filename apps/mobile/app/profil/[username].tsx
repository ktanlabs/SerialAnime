import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Heart, MessageSquare } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../../src/api";
import { fmtDate, fmtRelative } from "../../src/format";
import { LoadingBlock, usePalette, useRemote, useSession, useToast } from "../../src/state";
import { ProfileShowcaseBlock } from "../../src/showcase";
import { radius, space } from "../../src/theme";
import type { ProfileResponse } from "../../src/types";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Txt,
  Touch,
  bannerColors,
} from "../../src/ui";

/** Genel profil: gizli hesapta gönderiler yalnızca takipçilere gelir (karar sunucuda). */
export default function PublicProfileScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ username: string }>();
  const username = params.username ?? "";
  const { status } = useSession();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const { data, loading, reload } = useRemote<ProfileResponse>(
    username ? `/api/app/profile/${encodeURIComponent(username)}` : null,
  );

  const toggleFollow = useCallback(async () => {
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    if (!username) return;
    setBusy(true);
    try {
      const edge = data?.relation?.edge;
      if (edge === "following" || edge === "requested") {
        await api(`/api/users/${encodeURIComponent(username)}/follow`, { method: "DELETE" });
      } else {
        await api(`/api/users/${encodeURIComponent(username)}/follow`, { method: "POST" });
      }
      await reload(true);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [data?.relation?.edge, reload, router, status, toast, username]);

  const openConversation = async () => {
    if (status !== "auth" || !username) {
      router.push("/giris");
      return;
    }
    try {
      const result = await api<{ conversation: { id: string } }>("/api/conversations", {
        method: "POST",
        body: { username },
      });
      router.push(`/mesajlar/${result.conversation.id}`);
    } catch (error) {
      toast(errorMessage(error));
    }
  };

  if (loading && !data) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
        <LoadingBlock label="Profil yükleniyor" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top + space.xl }}>
        <EmptyState title="Profil bulunamadı" actionLabel="Geri" onAction={() => router.back()} />
      </View>
    );
  }

  const { profile, relation } = data;
  const following = relation?.edge === "following";
  const requested = relation?.edge === "requested";

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Touch onPress={() => router.back()} accessibilityLabel="Geri">
          <View style={styles.iconButton}>
            <ArrowLeft size={18} color={palette.foreground} />
          </View>
        </Touch>
        <Txt weight="semibold" size={16} numberOfLines={1}>
          @{profile.username}
        </Txt>
      </View>

      <FlatList
        data={data.posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.lg }}>
            <View
              style={{
                height: 76,
                borderRadius: 14,
                backgroundColor: bannerColors(profile.bannerKey)[1],
              }}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
              <Avatar uri={profile.image} name={profile.username} size={66} />
              <View style={{ flex: 1, gap: 3 }}>
                <Txt weight="bold" size={19} numberOfLines={1}>
                  @{profile.username}
                </Txt>
                <Txt size={12} tone="muted">
                  {profile.followerCount} takipçi · {profile.followingCount} takip ·{" "}
                  {fmtDate(profile.createdAt)}
                </Txt>
                <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                  {profile.isPrivate ? <Badge label="Gizli" /> : null}
                  {data.badges.slice(0, 3).map((badge) => (
                    <Badge key={badge} label={badge} tone="primary" />
                  ))}
                </View>
              </View>
            </View>

            {profile.bio ? (
              <Txt size={13.5} style={{ lineHeight: 20 }}>
                {profile.bio}
              </Txt>
            ) : null}

            <ProfileShowcaseBlock showcase={data.showcase} />

            {!profile.isSelf ? (
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Button
                  label={following ? "Takibi bırak" : requested ? "İstek gönderildi" : "Takip et"}
                  variant={following || requested ? "outline" : "primary"}
                  onPress={toggleFollow}
                  loading={busy}
                  style={{ flex: 1 }}
                />
                <Button label="Mesaj" variant="outline" onPress={openConversation} style={{ flex: 0.7 }} />
              </View>
            ) : (
              <Button label="Profilimi yönet" variant="outline" onPress={() => router.push("/ayarlar")} />
            )}

            <View style={styles.sectionRow}>
              <Txt weight="semibold" size={15}>
                Gönderiler
              </Txt>
              {!data.canSeePosts ? (
                <Txt size={11.5} tone="muted">
                  Gizli hesap
                </Txt>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: space.lg }}>
            <Card>
              <Txt size={13} tone="muted">
                {data.canSeePosts
                  ? "Henüz gönderi yok."
                  : "Bu hesap gizli. Gönderileri görmek için takip isteğinin kabul edilmesi gerekir."}
              </Txt>
            </Card>
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
            <Card style={{ gap: space.sm }}>
              <Txt size={11.5} tone="muted">
                {fmtRelative(item.createdAt)}
              </Txt>
              <Txt size={14} style={{ lineHeight: 21 }}>
                {item.body}
              </Txt>
              <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
                <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
                  <Heart size={14} color={palette.mutedForeground} />
                  <Txt size={11.5} tone="muted">
                    {item.likeCount}
                  </Txt>
                </View>
                <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
                  <MessageSquare size={14} color={palette.mutedForeground} />
                  <Txt size={11.5} tone="muted">
                    {item.replyCount}
                  </Txt>
                </View>
              </View>
            </Card>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: space.sm,
  },
});
