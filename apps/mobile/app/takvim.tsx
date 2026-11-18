import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { CalendarClock } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { mediaUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { usePalette, useRemote } from "../src/state";
import { radius, space } from "../src/theme";
import { EmptyState, Skeleton, Txt, Touch } from "../src/ui";

/**
 * Yayın takvimi — web'deki `/takvim` sayfasının native karşılığı.
 * Saatler cihazın yerel dilimine göre gösterilir; gün başlıkları yerel gece yarısına göre bölünür.
 */

interface AiringEntry {
  animeId: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  episode: number;
  airingAt: string;
}

interface DaySection {
  key: string;
  title: string;
  data: AiringEntry[];
}

const DAY_FORMAT = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long" });
const TIME_FORMAT = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export default function CalendarScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { data, loading, reload } = useRemote<{ entries: AiringEntry[]; generatedAt: string }>(
    "/api/app/calendar",
  );
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const sections = useMemo<DaySection[]>(() => {
    const now = Date.now();
    const groups = new Map<string, DaySection>();
    for (const entry of data?.entries ?? []) {
      const date = new Date(entry.airingAt);
      if (Number.isNaN(date.getTime())) continue;
      const key = dayKey(date);
      const label = date.toDateString() === new Date().toDateString() ? "Bugün" : DAY_FORMAT.format(date);
      const section = groups.get(key) ?? {
        key,
        title: `${label.charAt(0).toLocaleUpperCase("tr")}${label.slice(1)}`,
        data: [],
      };
      section.data.push(entry);
      groups.set(key, section);
    }
    return [...groups.values()]
      .map((section) => ({
        ...section,
        data: section.data.sort(
          (a, b) => new Date(a.airingAt).getTime() - new Date(b.airingAt).getTime(),
        ),
      }))
      .filter((section) => section.data.some((entry) => new Date(entry.airingAt).getTime() >= now - 6 * 3600_000));
  }, [data]);

  return (
    <View style={[styles.root, { backgroundColor: palette.background, paddingTop: insets.top }]}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => `${item.animeId}-${item.episode}-${item.airingAt}`}
        stickySectionHeadersEnabled={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={{ gap: space.md }}>
            <AppHeader title="Yayın takvimi" subtitle="Saatler yerel diliminde" back />
            <View style={[styles.summary, { borderColor: palette.border, backgroundColor: palette.card }]}>
              <CalendarClock size={16} color={palette.primary} />
              <Txt size={12.5} tone="muted" style={{ flex: 1 }}>
                Önümüzdeki günlerin bölümleri — bulunduğun saat dilimine göre.
              </Txt>
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead}>
            <Txt size={13} weight="bold" style={{ letterSpacing: -0.2 }}>
              {section.title}
            </Txt>
            <Txt size={11} tone="muted">
              {section.data.length} bölüm
            </Txt>
          </View>
        )}
        renderItem={({ item }) => <AiringRow entry={item} onPress={() => router.push(`/anime/${item.animeId}`)} />}
        ListEmptyComponent={
          loading && !data ? (
            <View style={{ gap: space.sm, padding: space.lg }}>
              <Skeleton height={54} radius={radius.card} />
              <Skeleton height={54} radius={radius.card} />
              <Skeleton height={54} radius={radius.card} />
            </View>
          ) : (
            <View style={{ padding: space.lg }}>
              <EmptyState
                title="Yaklaşan yayın yok"
                text="Takvimde bu hafta için kayıtlı bölüm bulunmuyor. Yeni sezonlar eklendiğinde burada görünür."
              />
            </View>
          )
        }
      />
    </View>
  );
}

function AiringRow({ entry, onPress }: { entry: AiringEntry; onPress: () => void }) {
  const palette = usePalette();
  const cover = mediaUrl(entry.coverUrl);
  const date = new Date(entry.airingAt);

  return (
    <Touch onPress={onPress} accessibilityLabel={`${entry.title} ${entry.episode}. bölüm`}>
      <View style={[styles.row, { borderColor: palette.border, backgroundColor: palette.card }]}>
        <View style={[styles.cover, { backgroundColor: palette.muted }]}>
          {cover ? <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={13.5} weight="semibold" numberOfLines={2}>
            {entry.title}
          </Txt>
          <Txt size={11.5} tone="muted">
            {entry.episode}. bölüm
          </Txt>
        </View>
        <View style={[styles.time, { backgroundColor: palette.accent }]}>
          <Txt size={12} weight="semibold" style={{ color: palette.accentForeground }}>
            {TIME_FORMAT.format(date)}
          </Txt>
        </View>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: space.xxxl, gap: space.xs },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
    padding: space.md,
    marginHorizontal: space.lg,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    padding: space.sm,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cover: { width: 40, height: 56, borderRadius: radius.sm, overflow: "hidden" },
  time: { borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 },
});
