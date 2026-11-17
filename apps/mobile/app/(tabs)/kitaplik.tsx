import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { PosterCard } from "../../src/poster";
import { usePalette, useRemote, useSession } from "../../src/state";
import { radius, space } from "../../src/theme";
import { useLayout } from "../../src/tv";
import type { LibraryResponse } from "../../src/types";
import { Button, Chip, EmptyState, Skeleton, Txt } from "../../src/ui";

const FILTERS = [
  { id: "all", label: "Tümü" },
  { id: "watching", label: "İzliyorum" },
  { id: "completed", label: "Bitirdim" },
  { id: "planned", label: "İzleyeceğim" },
  { id: "on_hold", label: "Beklemede" },
  { id: "dropped", label: "Bıraktım" },
  { id: "liked", label: "Beğendim" },
  { id: "saved", label: "Kaydettim" },
] as const;

/** Kütüphane: sunucudaki kütüphane kayıtları (web ile aynı tablo ve aynı süzgeçler). */
export default function LibraryScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { width, posterColumns } = useLayout();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [refreshing, setRefreshing] = useState(false);

  const { data, loading, reload } = useRemote<LibraryResponse>(`/api/app/library?filter=${filter}`);

  useFocusEffect(
    useCallback(() => {
      if (status === "auth") void reload(true);
    }, [reload, status]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  if (status !== "auth") {
    return (
      <Page header={<AppHeader title="Kitaplık" />}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Kitaplık
        </Txt>
        <EmptyState
          title="Kitaplığın burada başlar"
          text="İzlediklerini, puanlarını ve sonra izleyeceklerini kaydetmek için giriş yap."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
        <Button label="Ücretsiz hesap aç" variant="outline" onPress={() => router.push("/kayit")} full />
      </Page>
    );
  }

  const items = data?.items ?? [];
  const cardWidth = Math.floor(
    (width - space.lg * 2 - space.md * (posterColumns - 1)) / posterColumns,
  );

  return (
    <Page refreshing={refreshing} onRefresh={onRefresh}>
      <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
        Kitaplık
      </Txt>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
      >
        {FILTERS.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.label}
            active={filter === entry.id}
            onPress={() => setFilter(entry.id)}
          />
        ))}
      </ScrollView>

      {loading && items.length === 0 ? (
        <View style={styles.grid}>
          {Array.from({ length: 6 }).map((_, index) => (
            <View key={index} style={{ width: cardWidth, gap: space.sm }}>
              <Skeleton height={Math.round(cardWidth * 1.5)} radius={radius.card} />
              <Skeleton height={10} width="80%" />
            </View>
          ))}
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          title="Burada henüz bir şey yok"
          text="Katalogdan bir anime açıp durumunu seç; kaydı burada görünsün."
          actionLabel="Kataloğa git"
          onAction={() => router.push("/(tabs)/kesfet")}
        />
      ) : (
        <View style={styles.grid}>
          {items.map((item) => (
            <PosterCard
              key={item.id}
              item={item}
              width={cardWidth}
              onPress={() => router.push(`/anime/${item.id}`)}
              showProgress={item.episodesWatched > 0 && item.episodes ? true : false}
              progressPercent={
                item.episodes ? Math.min(100, (item.episodesWatched / item.episodes) * 100) : 0
              }
            />
          ))}
        </View>
      )}

      <Txt tone="muted" size={11.5} style={{ color: palette.mutedForeground }}>
        {items.length} kayıt listeleniyor. Kayıtlar sunucuda tutulur; tüm cihazlarda aynıdır.
      </Txt>
    </Page>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: space.lg },
});
