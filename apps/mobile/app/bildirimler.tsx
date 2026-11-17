import { useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, Bell } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { api } from "../src/api";
import { fmtRelative } from "../src/format";
import { usePalette, useRemote, useSession } from "../src/state";
import { font, radius, space } from "../src/theme";
import { Avatar, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

interface NotificationItem {
  id: string;
  type?: string;
  readAt?: string | null;
  createdAt?: string;
  actorUsername?: string | null;
  actorImage?: string | null;
  targetType?: string | null;
  targetId?: string | null;
}

interface NotificationGroup {
  type?: string;
  label?: string;
  items?: NotificationItem[];
}

const TYPE_TR: Record<string, string> = {
  follow: "seni takip etti",
  follow_request: "takip isteği gönderdi",
  follow_accepted: "takip isteğini kabul etti",
  post_like: "gönderini beğendi",
  post_reply: "gönderine yanıt verdi",
  reply_like: "yanıtını beğendi",
  mention: "senden bahsetti",
  message: "sana mesaj gönderdi",
  badge: "sana rozet verdi",
  release: "yeni sürüm yayınlandı",
  system: "sistem bildirimi",
};

/** Bildirimler. Sunucu türe göre gruplar; okunmamış varsa açılışta okundu işaretlenir. */
export default function NotificationsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const [refreshing, setRefreshing] = useState(false);

  const notifications = useRemote<{ groups: NotificationGroup[]; unreadCount: number }>(
    status === "auth" ? "/api/notifications" : null,
  );

  useFocusEffect(
    useCallback(() => {
      if (status !== "auth") return;
      void notifications.reload(true).then(() => {
        if ((notifications.data?.unreadCount ?? 0) > 0) {
          void api("/api/notifications/read", { method: "POST", body: {} }).catch(() => undefined);
        }
      });
    }, [notifications, status]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await notifications.reload(true);
    setRefreshing(false);
  }, [notifications]);

  const rows = (notifications.data?.groups ?? []).flatMap((group) =>
    (group.items ?? []).map((item) => ({ ...item, groupLabel: group.label ?? group.type })),
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={styles.header}>
        <Touch onPress={() => router.back()} accessibilityLabel="Geri">
          <View style={styles.backButton}>
            <ArrowLeft size={18} color={palette.foreground} />
          </View>
        </Touch>
        <Txt weight="bold" size={17}>
          Bildirimler
        </Txt>
      </View>

      {status !== "auth" ? (
        <EmptyState
          title="Giriş yapmalısın"
          text="Bildirimler hesabına bağlıdır."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
      ) : notifications.loading && rows.length === 0 ? (
        <View style={{ padding: space.lg, gap: space.md }}>
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} height={54} radius={radius.card} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          title="Bildirim yok"
          text="Beğeniler, yanıtlar ve takip istekleri burada toplanır."
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item, index) => item.id ?? String(index)}
          refreshing={refreshing}
          onRefresh={onRefresh}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: space.xxxl }}
          renderItem={({ item }) => {
            const label = (item.type && TYPE_TR[item.type]) || item.groupLabel || "bildirim";
            return (
              <View
                style={[
                  styles.row,
                  {
                    borderColor: item.readAt ? palette.border : palette.primary,
                    backgroundColor: palette.card,
                  },
                ]}
              >
                <Avatar uri={item.actorImage} name={item.actorUsername ?? "S"} size={34} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={13} weight="medium" numberOfLines={2}>
                    {item.actorUsername ? `@${item.actorUsername} ` : ""}
                    {label}
                  </Txt>
                  <Txt size={11} tone="muted">
                    {fmtRelative(item.createdAt)}
                  </Txt>
                </View>
                {!item.readAt ? (
                  <View style={[styles.unreadDot, { backgroundColor: palette.primary }]} />
                ) : (
                  <Bell size={14} color={palette.mutedForeground} />
                )}
              </View>
            );
          }}
        />
      )}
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
  backButton: {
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
    minHeight: 58,
  },
  unreadDot: { width: 7, height: 7, borderRadius: 4 },
});
