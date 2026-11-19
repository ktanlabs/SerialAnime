import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { ChevronRight, ListVideo, Sparkles } from "lucide-react-native";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { mediaUrl } from "./api";
import { usePalette } from "./state";
import { radius, space } from "./theme";
import type { ProfileShowcaseData } from "./types";
import { Badge, Card, Touch, Txt } from "./ui";

/** Bağlantı çipinde alan adı gösterilir; etiketler sunucudan geliyor. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Profil vitrini: sabitlenmiş üç anime, sabitlenmiş liste ve sosyal bağlantılar.
 * Boş vitrin hiç çizilmez; sabitleme ayarlardan yapılır.
 */
export function ProfileShowcaseBlock({ showcase }: { showcase?: ProfileShowcaseData | null }) {
  const router = useRouter();
  const palette = usePalette();
  if (!showcase) return null;

  const { anime, badges, list, links } = showcase;
  if (anime.length === 0 && badges.length === 0 && !list && links.length === 0) return null;

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.titleRow}>
        <Sparkles size={15} color={palette.mikan} strokeWidth={2} />
        <Txt size={13.5} weight="semibold">
          Vitrin
        </Txt>
      </View>

      {anime.length > 0 ? (
        <View style={styles.posterRow}>
          {anime.map((item) => {
            const cover = mediaUrl(item.coverUrl);
            return (
              <Touch
                key={item.id}
                onPress={() => router.push(`/anime/${item.id}`)}
                style={{ flex: 1 }}
                accessibilityLabel={item.title}
              >
                <View style={[styles.poster, { backgroundColor: palette.muted, borderColor: palette.border }]}>
                  {cover ? (
                    <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} />
                  ) : (
                    <View style={styles.posterFallback}>
                      <Txt size={11} tone="muted" align="center" numberOfLines={3}>
                        {item.title}
                      </Txt>
                    </View>
                  )}
                </View>
                <Txt size={11.5} weight="medium" numberOfLines={2} style={{ marginTop: 4, lineHeight: 15 }}>
                  {item.title}
                </Txt>
              </Touch>
            );
          })}
        </View>
      ) : null}

      {list ? (
        <Touch onPress={() => router.push(`/liste/${list.id}`)} accessibilityLabel={list.name}>
          <View style={styles.listRow}>
            <ListVideo size={16} color={palette.mutedForeground} />
            <View style={{ flex: 1 }}>
              <Txt size={13.5} weight="semibold" numberOfLines={1}>
                {list.name}
              </Txt>
              <Txt size={11.5} tone="muted">
                {list.itemCount} anime · sabitlenmiş liste
              </Txt>
            </View>
            <ChevronRight size={15} color={palette.mutedForeground} />
          </View>
        </Touch>
      ) : null}

      {badges.length > 0 ? (
        <View style={styles.linkRow}>
          {badges.map((badge) => (
            <View
              key={badge.id}
              style={[styles.badgeChip, { borderColor: palette.border, backgroundColor: palette.muted }]}
            >
              <Txt size={11.5} weight="medium">
                {badge.title}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}

      {links.length > 0 ? (
        <View style={styles.linkRow}>
          {links.map((link) => (
            <Touch
              key={link.label}
              onPress={() => void Linking.openURL(link.url).catch(() => undefined)}
              accessibilityLabel={link.url}
            >
              <Badge label={hostOf(link.url)} />
            </Touch>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  posterRow: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  poster: {
    width: "100%",
    aspectRatio: 2 / 3,
    borderRadius: radius.card,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  posterFallback: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xs },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128,128,128,0.25)",
  },
  linkRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  badgeChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
});
