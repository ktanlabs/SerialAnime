import { useFocusEffect, useRouter } from "expo-router";
import { Bell, Compass, Flame, Heart, Library, MessageSquare } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { fmtRelative } from "../../src/format";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { ContinueCard, HeroBanner, PosterRail, PosterGridSkeleton } from "../../src/poster";
import { useSession } from "../../src/state";
import { useRemote } from "../../src/state";
import { usePalette } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import { useLayout } from "../../src/tv";
import type { HomeResponse, StreakResponse } from "../../src/types";
import { Avatar, Button, Card, SectionHeader, Skeleton, Touch, Txt } from "../../src/ui";

/**
 * Ana sayfa — sitenin akışıyla aynı sıra: vitrin → hızlı erişim → kaldığın yer →
 * "Senin için" → sezon → trend → yeni → topluluk → türler.
 */
export default function HomeScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { data, loading, error, reload } = useRemote<HomeResponse>("/api/app/home");
  const streak = useRemote<StreakResponse>(status === "auth" ? "/api/app/streak" : null);
  const [refreshing, setRefreshing] = useState(false);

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

  const spotlight = data?.spotlights?.[0] ?? null;

  return (
    <Page
      header={<AppHeader />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {data?.greeting ? (
        <Txt tone="muted" size={13}>
          {data.greeting}
        </Txt>
      ) : null}

      {loading && !data ? (
        <Skeleton height={340} radius={radius.sheet} />
      ) : spotlight ? (
        <HeroBanner item={spotlight} />
      ) : (
        <Card>
          <Txt weight="semibold" size={16}>
            Katalog hazırlanıyor
          </Txt>
          <Txt tone="muted" size={13} style={{ marginTop: 4 }}>
            {error ?? "İçerik yüklenemedi. Aşağı çekerek yenile."}
          </Txt>
        </Card>
      )}

      {streak.data ? <StreakStrip summary={streak.data} onPress={() => router.push("/liderlik")} /> : null}

      <QuickLinks />

      {data?.continueWatching?.length ? (
        <View style={{ gap: space.md }}>
          <SectionHeader index="01" title="Kaldığın yer" hint="Devam etmek için dokun" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.md, paddingRight: space.lg }}
          >
            {data.continueWatching.map((item) => (
              <ContinueCard key={`${item.id}-${item.episodeNumber}`} item={item} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {loading && !data ? (
        <PosterGridSkeleton count={3} />
      ) : (
        (data?.rails ?? []).map((rail, index) => (
          <PosterRail
            key={rail.id}
            index={String(index + (data?.continueWatching?.length ? 2 : 1)).padStart(2, "0")}
            title={rail.title}
            hint={rail.hint}
            items={rail.items}
            actionLabel="Tümü"
            onAction={() => router.push("/(tabs)/kesfet")}
          />
        ))
      )}

      {data?.community?.length ? (
        <View style={{ gap: space.md }}>
          <SectionHeader index="05" title="Topluluk" hint="Son gönderiler" actionLabel="Akış" onAction={() => router.push("/(tabs)/topluluk")} />
          {data.community.map((post) => (
            <Touch key={post.id} onPress={() => router.push("/(tabs)/topluluk")}>
              <Card>
                <View style={styles.postHead}>
                  <Avatar uri={post.author.image} name={post.author.name} size={30} />
                  <View style={{ flex: 1 }}>
                    <Txt size={13} weight="semibold" numberOfLines={1}>
                      {post.author.name}
                    </Txt>
                    <Txt size={11} tone="muted">
                      @{post.author.username ?? "kullanici"} · {fmtRelative(post.createdAt)}
                    </Txt>
                  </View>
                  <View style={styles.counts}>
                    <Heart size={13} color={palette.mutedForeground} strokeWidth={2} />
                    <Txt size={11} tone="muted">
                      {post.likeCount}
                    </Txt>
                    <MessageSquare size={13} color={palette.mutedForeground} strokeWidth={2} />
                    <Txt size={11} tone="muted">
                      {post.replyCount}
                    </Txt>
                  </View>
                </View>
                <Txt size={13.5} numberOfLines={3} style={{ marginTop: space.sm, lineHeight: 20 }}>
                  {post.body}
                </Txt>
              </Card>
            </Touch>
          ))}
        </View>
      ) : null}

      {status !== "auth" ? (
        <Card style={{ gap: space.md }}>
          <Txt weight="semibold" size={16}>
            Listene ekle, kaldığın yerden devam et
          </Txt>
          <Txt tone="muted" size={13}>
            Ücretsiz hesap aç; izleme geçmişin, puanların ve listelerin tüm cihazlarda aynı kalır.
          </Txt>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button label="Hesap aç" onPress={() => router.push("/kayit")} />
            <Button label="Giriş" variant="outline" onPress={() => router.push("/giris")} />
          </View>
        </Card>
      ) : null}

      <View style={{ gap: space.md }}>
        <SectionHeader index="06" title="Türe göre gez" hint="Tek dokunuşla süz" />
        <GenreStrip />
      </View>
    </Page>
  );
}

const QUICK = [
  { label: "Keşfet", icon: Compass, href: "/(tabs)/kesfet" as const },
  { label: "Kitaplık", icon: Library, href: "/(tabs)/kitaplik" as const },
  { label: "Topluluk", icon: MessageSquare, href: "/(tabs)/topluluk" as const },
  { label: "Bildirim", icon: Bell, href: "/bildirimler" as const },
];

/** Ana sayfada seri şeridi: web'deki Anime Streak kartının kompakt hâli. */
function StreakStrip({ summary, onPress }: { summary: StreakResponse; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Touch onPress={onPress} accessibilityLabel="Anime serin">
      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.card,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: summary.todayActive ? "rgba(249,115,22,0.16)" : palette.muted,
            }}
          >
            <Flame
              size={17}
              color={summary.todayActive ? "#f97316" : palette.mutedForeground}
              strokeWidth={2.2}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={11.5} tone="muted" weight="semibold">
              Anime Streak
            </Txt>
            <Txt size={14} weight="semibold">
              {summary.current > 0 ? `${summary.current} günlük seri` : "Seri başlamadı"}
            </Txt>
          </View>
          <View style={{ flexDirection: "row", gap: 4, alignItems: "center" }}>
            {summary.week.map((day) => (
              <View
                key={day.day}
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 3.5,
                  backgroundColor: day.active ? "#f97316" : palette.muted,
                  borderWidth: day.today ? 1 : 0,
                  borderColor: day.active ? "#f97316" : palette.mutedForeground,
                }}
              />
            ))}
          </View>
        </View>
        <Txt size={11.5} tone="muted">
          {summary.todayActive
            ? "Bugün tamam — seri devam ediyor."
            : summary.atRisk
              ? "Seriyi koru: bugün henüz bölüm izlemedin."
              : "Bugün bir bölüm izle, seri başlasın."}
        </Txt>
      </Card>
    </Touch>
  );
}

function QuickLinks() {
  const router = useRouter();
  const palette = usePalette();
  return (
    <View style={styles.quickGrid}>
      {QUICK.map((entry) => (
        <Touch key={entry.label} onPress={() => router.push(entry.href)} style={{ flex: 1 }}>
          <View
            style={[
              styles.quickTile,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <entry.icon size={19} color={palette.mutedForeground} strokeWidth={1.9} />
            <Txt size={11.5} weight="medium">
              {entry.label}
            </Txt>
          </View>
        </Touch>
      ))}
    </View>
  );
}

const GENRES = [
  "Action",
  "Romance",
  "Comedy",
  "Fantasy",
  "Drama",
  "Sci-Fi",
  "Mystery",
  "Slice of Life",
];

const GENRE_TR: Record<string, string> = {
  Action: "Aksiyon",
  Romance: "Romantik",
  Comedy: "Komedi",
  Fantasy: "Fantastik",
  Drama: "Dram",
  "Sci-Fi": "Bilim kurgu",
  Mystery: "Gizem",
  "Slice of Life": "Günlük yaşam",
};

function GenreStrip() {
  const router = useRouter();
  const palette = usePalette();
  return (
    <View style={styles.genreGrid}>
      {GENRES.map((genre) => (
        <Touch
          key={genre}
          onPress={() => router.push({ pathname: "/(tabs)/kesfet", params: { tur: genre } })}
          style={{ width: "48%" }}
        >
          <View
            style={[
              styles.genreTile,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <Txt size={13} weight="medium">
              {GENRE_TR[genre] ?? genre}
            </Txt>
            <Compass size={13} color={palette.mutedForeground} />
          </View>
        </Touch>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: space.sm },
  logo: { width: 26, height: 26, borderRadius: 7 },
  iconButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  signInPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  quickGrid: { flexDirection: "row", gap: space.sm },
  quickTile: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  postHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  counts: { flexDirection: "row", alignItems: "center", gap: 4 },
  genreGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.sm },
  genreTile: {
    height: 46,
    borderRadius: radius.field,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
