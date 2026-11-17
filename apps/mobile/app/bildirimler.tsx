import { useFocusEffect, useRouter } from "expo-router";
import {
  AtSign,
  Bell,
  BellRing,
  Heart,
  MessageCircle,
  Repeat2,
  Settings2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { api } from "../src/api";
import { fmtRelative } from "../src/format";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Avatar, Card, Chip, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

interface NotificationActor {
  id: string;
  username: string | null;
  image: string | null;
}

interface NotificationGroup {
  id: string;
  type: string;
  actors: NotificationActor[];
  extraActorCount: number;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
  read: boolean;
}

const TEXT_TR: Record<string, string> = {
  like: "gönderini beğendi",
  reply: "gönderine yanıt verdi",
  mention: "senden bahsetti",
  repost: "gönderini yeniden paylaştı",
  follow: "seni takip etti",
  follow_accept: "takip isteğini kabul etti",
  follow_request: "takip isteği gönderdi",
  system: "sistem bildirimi",
};

const FILTERS = [
  { id: "all", label: "Tümü", types: null },
  { id: "etkilesim", label: "Etkileşim", types: ["like", "reply", "repost"] },
  { id: "bahsetme", label: "Bahsetme", types: ["mention"] },
  { id: "takip", label: "Takip", types: ["follow", "follow_accept", "follow_request"] },
] as const;

/** "ahmet", "ahmet ve zeynep", "ahmet, zeynep ve 3 kişi daha" — sitenin `summarizeActors`'ı. */
function summarizeActors(group: NotificationGroup): string {
  const names = group.actors.map((actor) => actor.username ?? "bir kullanıcı");
  if (names.length === 0) return "";
  if (names.length === 1 && group.extraActorCount === 0) return names[0] as string;
  if (group.extraActorCount === 0) return `${names.slice(0, -1).join(", ")} ve ${names[names.length - 1]}`;
  return `${names.join(", ")} ve ${group.extraActorCount} kişi daha`;
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Bugün";
  if (date.toDateString() === yesterday.toDateString()) return "Dün";
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function iconFor(type: string) {
  if (type === "like") return Heart;
  if (type === "reply") return MessageCircle;
  if (type === "mention") return AtSign;
  if (type === "repost") return Repeat2;
  if (type === "follow_accept") return UserCheck;
  if (type === "follow" || type === "follow_request") return UserPlus;
  return Bell;
}

/**
 * Bildirimler — sitenin sayfasıyla aynı: tür süzgeçleri, güne göre gruplama, aktör özeti
 * ("ahmet ve 3 kişi daha"), okunmamış vurgusu ve hedefe gitme. Sayfa açılınca tümü okundu sayılır.
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [refreshing, setRefreshing] = useState(false);

  const remote = useRemote<{ groups: NotificationGroup[]; unreadCount: number }>(
    status === "auth" ? "/api/notifications" : null,
  );

  const reload = remote.reload;
  const unreadCount = remote.data?.unreadCount ?? 0;
  useFocusEffect(
    useCallback(() => {
      if (status !== "auth") return;
      void reload(true).then(() => {
        if (unreadCount > 0) {
          void api("/api/notifications/read", { method: "POST", body: {} }).catch(() => undefined);
        }
      });
    }, [reload, status, unreadCount]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const groups = remote.data?.groups ?? [];
  const unread = remote.data?.unreadCount ?? 0;

  const active = FILTERS.find((entry) => entry.id === filter) ?? FILTERS[0];
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of FILTERS) {
      map[entry.id] = entry.types
        ? groups.filter((group) => (entry.types as readonly string[]).includes(group.type)).length
        : groups.length;
    }
    return map;
  }, [groups]);

  const filtered = active.types
    ? groups.filter((group) => (active.types as readonly string[]).includes(group.type))
    : groups;

  const days = useMemo(() => {
    const buckets = new Map<string, NotificationGroup[]>();
    for (const group of filtered) {
      const label = dayLabel(group.createdAt);
      const bucket = buckets.get(label);
      if (bucket) bucket.push(group);
      else buckets.set(label, [group]);
    }
    return [...buckets.entries()].map(([label, items]) => ({ label, items }));
  }, [filtered]);

  const open = (group: NotificationGroup) => {
    const actor = group.actors[0];
    if (group.targetType === "post" && group.targetId) {
      router.push(`/gonderi/${group.targetId}`);
      return;
    }
    if ((group.type === "follow" || group.type === "follow_accept") && actor?.username) {
      router.push(`/profil/${actor.username}`);
      return;
    }
    if (group.type === "follow_request") {
      router.push("/ayarlar");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Page
        header={
          <AppHeader
            title="Bildirimler"
            back
            subtitle="Beğeniler, yanıtlar, bahsetmeler ve takipler"
            right={
              <Touch onPress={() => router.push("/ayarlar")} accessibilityLabel="Bildirim tercihleri">
                <View style={styles.iconButton}>
                  <Settings2 size={18} color={palette.mutedForeground} />
                </View>
              </Touch>
            }
          />
        }
        refreshing={refreshing}
        onRefresh={status === "auth" ? onRefresh : undefined}
      >
        {status !== "auth" ? (
          <EmptyState
            title="Bildirimler için giriş yap"
            text="Beğeniler, yanıtlar, bahsetmeler ve takipler tek akışta toplanır."
            actionLabel="Giriş yap"
            onAction={() => router.push("/giris")}
          />
        ) : remote.loading && groups.length === 0 ? (
          <View style={{ gap: space.sm }}>
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} height={62} radius={radius.card} />
            ))}
          </View>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space.sm }}
            >
              {FILTERS.map((entry) => (
                <Chip
                  key={entry.id}
                  label={`${entry.label} · ${counts[entry.id] ?? 0}`}
                  active={filter === entry.id}
                  onPress={() => setFilter(entry.id)}
                />
              ))}
            </ScrollView>

            {unread > 0 ? (
              <View
                style={[
                  styles.banner,
                  { borderColor: palette.primary, backgroundColor: palette.accent },
                ]}
              >
                <BellRing size={15} color={palette.primary} />
                <Txt size={12.5} weight="semibold" style={{ color: palette.primary }}>
                  {unread} yeni bildirim
                </Txt>
                <Txt size={11} tone="muted">
                  bu sayfayı açınca okundu sayıldı
                </Txt>
              </View>
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState
                title={groups.length === 0 ? "Henüz bildirimin yok" : "Bu türde bildirim yok"}
                text={
                  groups.length === 0
                    ? "Biri seni takip ettiğinde, gönderini beğendiğinde ya da yanıtladığında burada görünecek."
                    : undefined
                }
                actionLabel={groups.length === 0 ? "Topluluğa git" : undefined}
                onAction={() => router.push("/topluluk")}
              />
            ) : null}

            {days.map((day) => (
              <View key={day.label} style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                  <Txt size={13} weight="semibold">
                    {day.label}
                  </Txt>
                  <Txt size={11} tone="muted">
                    {day.items.length} bildirim
                  </Txt>
                </View>
                <Card padded={false}>
                  {day.items.map((group, index) => {
                    const Icon = iconFor(group.type);
                    const actor = group.actors[0];
                    return (
                      <View key={group.id}>
                        {index > 0 ? (
                          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }} />
                        ) : null}
                        <Touch onPress={() => open(group)} scaleOnPress={false}>
                          <View
                            style={[
                              styles.row,
                              !group.read ? { backgroundColor: palette.accent } : null,
                            ]}
                          >
                            <View>
                              <Avatar uri={actor?.image} name={actor?.username ?? "?"} size={38} />
                              <View
                                style={[
                                  styles.typeBadge,
                                  { backgroundColor: palette.background, borderColor: palette.border },
                                ]}
                              >
                                <Icon size={10} color={palette.primary} />
                              </View>
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Txt size={13} style={{ lineHeight: 19 }}>
                                <Txt size={13} weight="semibold">
                                  {summarizeActors(group)}
                                </Txt>{" "}
                                {TEXT_TR[group.type] ?? "bildirim"}
                              </Txt>
                              <Txt size={11} tone="muted">
                                {fmtRelative(group.createdAt)}
                              </Txt>
                            </View>
                            {!group.read ? (
                              <View style={[styles.dot, { backgroundColor: palette.primary }]} />
                            ) : null}
                          </View>
                        </Touch>
                      </View>
                    );
                  })}
                </Card>
              </View>
            ))}

            <Card style={{ gap: space.xs }}>
              <Txt size={13} weight="semibold">
                Bildirim ayarları
              </Txt>
              <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
                Hangi türde bildirim alacağını ayarlardan tek tek kapatabilirsin.
              </Txt>
              <Touch onPress={() => router.push("/ayarlar")} scaleOnPress={false}>
                <Txt size={12.5} weight="semibold" tone="primary">
                  Tercihleri aç
                </Txt>
              </Touch>
            </Card>
          </>
        )}
      </Page>
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    flexWrap: "wrap",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    minHeight: 62,
  },
  typeBadge: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
