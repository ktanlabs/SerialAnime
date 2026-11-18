import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Play, Plus } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { mediaUrl } from "./api";
import { fmtEpisodes, fmtScore } from "./format";
import { usePalette } from "./state";
import { font, radius, space } from "./theme";
import { useLayout } from "./tv";
import type { AnimeCard, ContinueItem, SpotlightItem } from "./types";
import { Badge, ProgressBar, SectionHeader, Skeleton, Touch, Txt } from "./ui";

/** Poster oranı: site kartlarıyla aynı (2:3). */
export const POSTER_RATIO = 1.5;

export function PosterCard({
  item,
  width,
  onPress,
  showProgress,
  progressPercent,
  badge,
}: {
  item: AnimeCard;
  width: number;
  onPress: () => void;
  showProgress?: boolean;
  progressPercent?: number;
  badge?: string;
}) {
  const palette = usePalette();
  const cover = mediaUrl(item.coverUrl);
  const height = Math.round(width * POSTER_RATIO);

  return (
    <Touch onPress={onPress} style={{ width }} accessibilityLabel={item.title}>
      <View
        style={{
          width,
          height,
          borderRadius: radius.card,
          overflow: "hidden",
          backgroundColor: palette.muted,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: palette.border,
        }}
      >
        {cover ? (
          <Image
            source={{ uri: cover }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
          />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.sm }}>
            <Txt numberOfLines={3} align="center" size={12} tone="muted" weight="medium">
              {item.title}
            </Txt>
          </View>
        )}

        {item.averageScore ? (
          <View style={styles.scorePill}>
            <Txt size={10.5} weight="bold" style={{ color: "#ffffff" }}>
              ★ {fmtScore(item.averageScore)}
            </Txt>
          </View>
        ) : null}

        {badge ? (
          <View style={styles.badgeWrap}>
            <Badge label={badge} tone="primary" />
          </View>
        ) : null}

        {showProgress ? (
          <View style={styles.progressWrap}>
            <ProgressBar value={progressPercent ?? 0} />
          </View>
        ) : null}
      </View>

      <Txt
        numberOfLines={2}
        size={12.5}
        weight="medium"
        style={{ marginTop: space.sm, lineHeight: 17 }}
      >
        {item.title}
      </Txt>
      <Txt size={11} tone="muted" numberOfLines={1} style={{ marginTop: 1 }}>
        {[item.format, item.seasonYear ? String(item.seasonYear) : null]
          .filter(Boolean)
          .join(" · ") || fmtEpisodes(item.episodes, null)}
      </Txt>
    </Touch>
  );
}

export function PosterRail({
  index,
  title,
  hint,
  items,
  actionLabel,
  onAction,
  bare,
}: {
  index?: string;
  title: string;
  hint?: string | null;
  items: AnimeCard[];
  actionLabel?: string;
  onAction?: () => void;
  /** `SectionBlock` içinde kullanılırken başlık tekrar edilmez. */
  bare?: boolean;
}) {
  const router = useRouter();
  const { railCardWidth } = useLayout();
  const palette = usePalette();
  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);

  if (items.length === 0) return null;

  return (
    <View style={{ gap: space.md }}>
      {bare ? null : (
        <SectionHeader index={index} title={title} hint={hint} actionLabel={actionLabel} onAction={onAction} />
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.md, paddingRight: bare ? 0 : space.lg }}
      >
        {items.map((item, position) => (
          <View
            key={item.id}
            onFocus={() => setFocusedIndex(position)}
            style={{
              borderRadius: radius.card + 3,
              borderWidth: focusedIndex === position ? 2 : 0,
              borderColor: palette.ring,
              padding: focusedIndex === position ? 2 : 0,
            }}
          >
            <PosterCard
              item={item}
              width={railCardWidth}
              onPress={() => router.push(`/anime/${item.id}`)}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function HeroBanner({ item }: { item: SpotlightItem }) {
  const router = useRouter();
  const palette = usePalette();
  const { width, isTV } = useLayout();
  const height = Math.min(isTV ? 460 : 380, Math.round(width * 0.92));
  const image = mediaUrl(item.bannerUrl ?? item.coverUrl);

  return (
    <Touch onPress={() => router.push(`/anime/${item.id}`)} accessibilityLabel={item.title}>
      <View
        style={{
          height,
          borderRadius: radius.sheet,
          overflow: "hidden",
          backgroundColor: palette.muted,
          justifyContent: "flex-end",
        }}
      >
        {image ? (
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} />
        ) : null}
        <LinearGradient
          colors={["rgba(6,6,10,0.05)", "rgba(6,6,10,0.55)", "rgba(6,6,10,0.96)"]}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ padding: space.lg, gap: space.sm }}>
          <View style={styles.heroMeta}>
            {item.genres.slice(0, 2).map((genre) => (
              <Txt key={genre} size={11} weight="semibold" style={{ color: "rgba(255,255,255,0.78)" }}>
                {genre.toUpperCase()}
              </Txt>
            ))}
            {item.averageScore ? (
              <Txt size={11} weight="semibold" style={{ color: "rgba(255,255,255,0.78)" }}>
                ★ {fmtScore(item.averageScore)}
              </Txt>
            ) : null}
          </View>
          <Txt
            numberOfLines={2}
            weight="bold"
            style={{ color: "#ffffff", fontSize: isTV ? 34 : 26, lineHeight: isTV ? 40 : 31, letterSpacing: -0.7 }}
          >
            {item.title}
          </Txt>
          {item.synopsis ? (
            <Txt numberOfLines={2} size={13} style={{ color: "rgba(255,255,255,0.72)", lineHeight: 19 }}>
              {item.synopsis.replace(/<[^>]+>/g, "")}
            </Txt>
          ) : null}
          <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.xs }}>
            <View style={styles.heroPlay}>
              <Play size={15} color="#0b0b0c" strokeWidth={2.6} />
              <Txt size={13.5} weight="semibold" style={{ color: "#0b0b0c" }}>
                İzle
              </Txt>
            </View>
            <View style={styles.heroGhost}>
              <Plus size={15} color="#ffffff" strokeWidth={2.2} />
              <Txt size={13.5} weight="medium" style={{ color: "#ffffff" }}>
                Listeme ekle
              </Txt>
            </View>
          </View>
        </View>
      </View>
    </Touch>
  );
}

export function ContinueCard({ item }: { item: ContinueItem }) {
  const router = useRouter();
  const palette = usePalette();
  const { width } = useLayout();
  const cardWidth = Math.min(300, Math.round(width * 0.62));
  const cover = mediaUrl(item.coverUrl);

  return (
    <Touch
      onPress={() => router.push(`/izle/${item.id}/${item.episodeNumber}`)}
      style={{ width: cardWidth }}
      accessibilityLabel={`${item.title} ${item.episodeNumber}. bölüm`}
    >
      <View
        style={{
          flexDirection: "row",
          gap: space.md,
          padding: space.md,
          borderRadius: radius.card,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: palette.border,
          backgroundColor: palette.card,
        }}
      >
        <View
          style={{
            width: 54,
            height: 78,
            borderRadius: radius.sm,
            overflow: "hidden",
            backgroundColor: palette.muted,
          }}
        >
          {cover ? <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </View>
        <View style={{ flex: 1, gap: 3, justifyContent: "center" }}>
          <Txt size={13.5} weight="semibold" numberOfLines={2}>
            {item.title}
          </Txt>
          <Txt size={11.5} tone="muted">
            {item.episodeNumber}. bölüm · %{item.percent}
          </Txt>
          <View style={{ marginTop: space.xs }}>
            <ProgressBar value={item.percent} />
          </View>
        </View>
      </View>
    </Touch>
  );
}

export function PosterGridSkeleton({ count = 6 }: { count?: number }) {
  const { posterColumns } = useLayout();
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={{ width: `${100 / posterColumns - 1.5}%`, gap: space.sm }}>
          <Skeleton height={170} radius={radius.card} />
          <Skeleton height={11} width="80%" />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scorePill: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: "rgba(8,8,12,0.72)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  badgeWrap: { position: "absolute", top: 6, right: 6 },
  progressWrap: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 8,
  },
  heroMeta: { flexDirection: "row", gap: space.md, alignItems: "center" },
  heroPlay: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffff",
    paddingHorizontal: space.lg,
    height: 40,
    borderRadius: radius.field,
  },
  heroGhost: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    paddingHorizontal: space.lg,
    height: 40,
    borderRadius: radius.field,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.lg },
});
