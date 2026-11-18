import { useRouter } from "expo-router";
import { Crown, Flame } from "lucide-react-native";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import type { LeaderboardEntry, LeaderboardResponse, StreakResponse } from "../src/types";
import { Avatar, Card, Chip, Divider, EmptyState, SectionHeader, Skeleton, Txt, Touch } from "../src/ui";

/**
 * Liderlik ve Anime Streak: web'deki `/liderlik` sayfası ve ana sayfa seri kartının native
 * karşılığı. Aynı sunucu fonksiyonları besliyor; sıralama yalnızca sunucuda yazılan XP'ye dayanır.
 */
export default function LeaderboardScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const [period, setPeriod] = useState<"week" | "all">("week");
  const [refreshing, setRefreshing] = useState(false);

  const streak = useRemote<StreakResponse>(status === "auth" ? "/api/app/streak" : null);
  const board = useRemote<LeaderboardResponse>(
    period === "all" ? "/api/app/leaderboard?donem=all" : "/api/app/leaderboard",
  );

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([streak.reload(true), board.reload(true)]);
    setRefreshing(false);
  }, [board, streak]);

  const summary = streak.data;

  return (
    <Page
      header={<AppHeader title="Liderlik" subtitle="Serin ve sıralaman" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {summary ? (
        <Card style={{ gap: space.sm }}>
          <View style={styles.streakHead}>
            <View
              style={[
                styles.flameBox,
                { backgroundColor: summary.todayActive ? "rgba(249,115,22,0.16)" : palette.muted },
              ]}
            >
              <Flame size={18} color={summary.todayActive ? "#f97316" : palette.mutedForeground} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={11.5} tone="muted" weight="semibold">
                Anime Streak
              </Txt>
              <Txt size={14.5} weight="semibold">
                {summary.current > 0 ? `${summary.current} günlük seri` : "Seri başlamadı"}
                <Txt size={12} tone="muted">
                  {"  "}· en iyi {summary.longest}
                </Txt>
              </Txt>
            </View>
          </View>

          <View style={styles.weekRow}>
            {summary.week.map((day) => (
              <View key={day.day} style={styles.weekCell}>
                <View
                  style={[
                    styles.weekDot,
                    {
                      backgroundColor: day.active ? "rgba(249,115,22,0.18)" : palette.muted,
                      borderColor: day.today ? "#f97316" : "transparent",
                    },
                  ]}
                >
                  <Txt size={10} weight="bold" style={{ color: day.active ? "#f97316" : palette.mutedForeground }}>
                    {day.active ? "●" : "·"}
                  </Txt>
                </View>
                <Txt size={9.5} tone={day.today ? "default" : "muted"}>
                  {day.weekday}
                </Txt>
              </View>
            ))}
          </View>

          <Txt size={11.5} tone="muted">
            {summary.todayActive
              ? "Bugün tamam — seri devam ediyor."
              : summary.atRisk
                ? "Seriyi koru: bugün henüz bölüm izlemedin."
                : "Bugün bir bölüm izle, seri başlasın."}
          </Txt>
        </Card>
      ) : null}

      <View style={styles.tabs}>
        <Chip label="Bu hafta" active={period === "week"} onPress={() => setPeriod("week")} />
        <Chip label="Tüm zamanlar" active={period === "all"} onPress={() => setPeriod("all")} />
      </View>

      <SectionHeader
        index="01"
        title="Liderlik tablosu"
        hint={board.data ? `${board.data.participants} kişi` : undefined}
      />

      {board.loading && !board.data ? (
        <View style={{ gap: space.sm }}>
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton key={index} height={54} radius={radius.card} />
          ))}
        </View>
      ) : !board.data || board.data.entries.length === 0 ? (
        <EmptyState
          title="Tablo henüz boş"
          text="Bu dönemde XP kazanan olmadı. Bir bölüm izleyip ilk sıraya geç."
          actionLabel="Kataloğa göz at"
          onAction={() => router.push("/(tabs)/kesfet")}
        />
      ) : (
        <>
          {board.data.viewer && board.data.viewer.rank > 50 ? (
            <Card style={{ gap: space.sm }}>
              <Txt size={11} tone="muted" weight="semibold">
                Senin sıran
              </Txt>
              <EntryRow entry={board.data.viewer} onPress={() => undefined} />
            </Card>
          ) : null}

          <Card padded={false}>
            {board.data.entries.map((entry, index) => (
              <View key={entry.userId}>
                {index > 0 ? <Divider /> : null}
                <EntryRow
                  entry={entry}
                  onPress={() =>
                    entry.username ? router.push(`/profil/${entry.username}`) : undefined
                  }
                />
              </View>
            ))}
          </Card>
        </>
      )}
    </Page>
  );
}

function EntryRow({ entry, onPress }: { entry: LeaderboardEntry; onPress: () => void }) {
  const palette = usePalette();
  const name = entry.displayName ?? entry.username ?? "İzleyici";
  const medal = entry.rank === 1 ? "#f59e0b" : entry.rank === 2 ? "#94a3b8" : entry.rank === 3 ? "#c2410c" : null;

  return (
    <Touch onPress={onPress} scaleOnPress={false} accessibilityLabel={`${entry.rank}. ${name}`}>
      <View
        style={[
          styles.row,
          entry.isViewer ? { backgroundColor: palette.accent } : null,
        ]}
      >
        <View style={[styles.rankBox, { backgroundColor: medal ? `${medal}22` : palette.muted }]}>
          {entry.rank === 1 ? (
            <Crown size={14} color={medal ?? palette.foreground} strokeWidth={2.2} />
          ) : (
            <Txt size={12.5} weight="bold" style={{ color: medal ?? palette.mutedForeground }}>
              {entry.rank}
            </Txt>
          )}
        </View>

        <Avatar uri={entry.image} name={name} size={34} />

        <View style={{ flex: 1 }}>
          <Txt size={13.5} weight="semibold" numberOfLines={1}>
            {name}
            {entry.isViewer ? " · sen" : ""}
          </Txt>
          <Txt size={11} tone="muted" numberOfLines={1}>
            Seviye {entry.level}
            {entry.username && entry.username !== name ? ` · @${entry.username}` : ""}
          </Txt>
        </View>

        <View style={{ alignItems: "flex-end" }}>
          <Txt size={13.5} weight="bold">
            {new Intl.NumberFormat("tr-TR").format(entry.periodXp)}
          </Txt>
          <Txt size={10} tone="muted">
            XP
          </Txt>
        </View>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  streakHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  flameBox: { width: 38, height: 38, borderRadius: radius.card, alignItems: "center", justifyContent: "center" },
  weekRow: { flexDirection: "row", gap: 4, marginTop: space.xs },
  weekCell: { flex: 1, alignItems: "center", gap: 3 },
  weekDot: { width: "100%", borderRadius: 6, borderWidth: 1, paddingVertical: 4, alignItems: "center" },
  tabs: { flexDirection: "row", gap: space.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 2,
    minHeight: 56,
  },
  rankBox: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
});
