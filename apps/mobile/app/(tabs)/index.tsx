import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { Bell, Compass, Heart, Library, MessageSquare } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { mediaUrl } from "../../src/api";
import { fmtRelative } from "../../src/format";
import { Page } from "../../src/page";
import { ContinueCard, HeroBanner, PosterRail, PosterGridSkeleton } from "../../src/poster";
import { useSession } from "../../src/state";
import { useRemote } from "../../src/state";
import { usePalette } from "../../src/state";
import { font, radius, space } from "../../src/theme";
import { useLayout } from "../../src/tv";
import type { HomeResponse } from "../../src/types";
import { Avatar, Button, Card, SectionHeader, Skeleton, Touch, Txt } from "../../src/ui";

/**
 * Ana sayfa — sitenin akışıyla aynı sıra: vitrin → hızlı erişim → kaldığın yer →
 * "Senin için" → sezon → trend → yeni → topluluk → türler.
 */
export default function HomeScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { isTV } = useLayout();
  const { user, unread, status } = useSession();
  const { data, loading, error, reload } = useRemote<HomeResponse>("/api/app/home");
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
      header={
        <View style={[styles.header, { paddingHorizontal: isTV ? space.xxl : space.lg }]}>
          <Touch
            onPress={() => router.push("/(tabs)/kesfet")}
            scaleOnPress={false}
            accessibilityLabel="SerialAnime"
            style={{ flex: 1 }}
          >
            <View style={styles.brand}>
              <Image source={require("../../assets/logo.png")} style={styles.logo} contentFit="contain" />
              <Txt weight="bold" size={17} style={{ letterSpacing: -0.4 }}>
                SerialAnime
              </Txt>
            </View>
          </Touch>

          <Touch onPress={() => router.push("/bildirimler")} accessibilityLabel="Bildirimler">
            <View style={styles.iconButton}>
              <Bell size={20} color={palette.foreground} strokeWidth={1.9} />
              {unread > 0 ? (
                <View style={[styles.dot, { backgroundColor: palette.destructive }]} />
              ) : null}
            </View>
          </Touch>

          <Touch
            onPress={() => router.push(user ? "/(tabs)/profil" : "/giris")}
            accessibilityLabel={user ? "Profil" : "Giriş yap"}
          >
            {user ? (
              <Avatar uri={user.image} name={user.name} size={34} />
            ) : (
              /* Oturum yokken harf yerine net bir çağrı: sitedeki "Giriş yap" düğmesinin karşılığı. */
              <View style={[styles.signInPill, { borderColor: palette.border }]}>
                <Txt size={12.5} weight="semibold">
                  Giriş
                </Txt>
              </View>
            )}
          </Touch>
        </View>
      }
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
