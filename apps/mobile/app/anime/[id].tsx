import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  Heart,
  Play,
  Share2,
  Star,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Linking, ScrollView, Share, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage, getBaseUrl, mediaUrl } from "../../src/api";
import { CommentsSection } from "../../src/comments";
import { fmtDate, fmtEpisodes, fmtScore, fmtSeason, statusLabel } from "../../src/format";
import { Page } from "../../src/page";
import { PosterCard } from "../../src/poster";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { radius, space } from "../../src/theme";
import { useLayout } from "../../src/tv";
import type { TitleResponse } from "../../src/types";
import {
  AppSheet,
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Skeleton,
  Txt,
  Touch,
} from "../../src/ui";

const STATUSES = [
  { id: "watching", label: "İzliyorum" },
  { id: "completed", label: "Bitirdim" },
  { id: "planned", label: "İzleyeceğim" },
  { id: "on_hold", label: "Beklemede" },
  { id: "dropped", label: "Bıraktım" },
] as const;

const RATINGS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

/**
 * Anime detayı: künye, bölümler, kütüphane kaydı ve benzerler. Kayıt güncellemeleri
 * `/api/library/[animeId]` üzerinden gider — web ile aynı uç nokta, aynı doğrulama.
 */
export default function AnimeDetailScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, isTV } = useLayout();
  const { status, refresh } = useSession();
  const { toast } = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { data, loading, error, reload } = useRemote<TitleResponse>(
    Number.isFinite(id) ? `/api/app/title/${id}` : null,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const anime = data?.anime;
  const library = data?.library ?? null;
  const watched = library?.episodesWatched ?? 0;

  const startEpisode = useMemo(() => {
    if (!data) return 1;
    const resume = data.resume;
    if (resume && !resume.completed && resume.positionSec > 5) return resume.episodeNumber;
    if (data.library?.episodesWatched) return Math.min(watched + 1, anime?.episodes ?? watched + 1);
    return 1;
  }, [data, watched, anime?.episodes]);

  const updateLibrary = async (patch: Record<string, unknown>) => {
    if (status !== "auth") {
      router.push("/giris");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/library/${id}`, { method: "PUT", body: patch });
      await reload(true);
      void refresh(true);
    } catch (caught) {
      toast(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background, padding: space.lg, gap: space.md }}>
        <Skeleton height={260} radius={radius.sheet} />
        <Skeleton height={22} width="70%" />
        <Skeleton height={14} width="45%" />
        <Skeleton height={90} />
      </View>
    );
  }

  if (error || !anime) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top + space.xl }}>
        <EmptyState
          title="Başlık açılamadı"
          text={error ?? "Bu içerik bulunamadı ya da yaş kısıtına takıldı."}
          actionLabel="Geri dön"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const cover = mediaUrl(anime.bannerUrl ?? anime.coverUrl);
  const heroHeight = Math.min(isTV ? 420 : 300, Math.round(width * 0.66));

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: heroHeight }}>
          {cover ? (
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : null}
          <LinearGradient
            colors={["rgba(6,6,10,0.15)", "rgba(6,6,10,0.6)", palette.background]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={{ paddingHorizontal: space.lg, marginTop: -heroHeight * 0.35, gap: space.md }}>
          <View style={{ flexDirection: "row", gap: space.md }}>
            {anime.coverUrl ? (
              <Image
                source={{ uri: mediaUrl(anime.coverUrl)! }}
                style={styles.cover}
                contentFit="cover"
              />
            ) : null}
            <View style={{ flex: 1, gap: 4, justifyContent: "flex-end" }}>
              <Txt weight="bold" size={22} style={{ letterSpacing: -0.6 }} numberOfLines={3}>
                {anime.title}
              </Txt>
              <Txt size={12.5} tone="muted" numberOfLines={1}>
                {[
                  fmtSeason(anime.season, anime.seasonYear),
                  anime.format,
                  fmtEpisodes(anime.episodes, anime.status),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Txt>
              <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
                {anime.averageScore ? (
                  <Badge label={`★ ${fmtScore(anime.averageScore)}`} tone="primary" />
                ) : null}
                {data?.stats && data.stats.ratingCount > 0 ? (
                  <Txt size={11.5} tone="muted">
                    {data.stats.ratingCount} oy · {data.stats.ratingAverage.toFixed(1).replace(".", ",")}/5
                  </Txt>
                ) : null}
                {anime.isAdult ? <Badge label="18+" tone="danger" /> : null}
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              label={`${startEpisode}. bölümü izle`}
              icon={<Play size={15} color={palette.primaryForeground} />}
              onPress={() => router.push(`/izle/${anime.id}/${startEpisode}`)}
              style={{ flex: 2 }}
            />
            <Button
              label={statusLabel(library?.status)}
              variant="outline"
              icon={<ChevronDown size={15} color={palette.foreground} />}
              onPress={() => setSheetOpen(true)}
              style={{ flex: 1.2 }}
            />
          </View>

          <View style={{ flexDirection: "row", gap: space.sm }}>
            <IconAction
              active={Boolean(library?.liked)}
              label="Beğen"
              icon={
                <Heart
                  size={16}
                  color={library?.liked ? palette.sakura : palette.mutedForeground}
                  fill={library?.liked ? palette.sakura : "transparent"}
                />
              }
              onPress={() => updateLibrary({ liked: !library?.liked })}
            />
            <IconAction
              active={Boolean(library?.saved)}
              label="Kaydet"
              icon={
                <Bookmark
                  size={16}
                  color={library?.saved ? palette.primary : palette.mutedForeground}
                  fill={library?.saved ? palette.primary : "transparent"}
                />
              }
              onPress={() => updateLibrary({ saved: !library?.saved })}
            />
            <IconAction
              active={Boolean(library?.rating)}
              label={library?.rating ? `${library.rating.toFixed(1)}★` : "Puanla"}
              icon={<Star size={16} color={library?.rating ? palette.mikan : palette.mutedForeground} />}
              onPress={() => setSheetOpen(true)}
            />
          </View>

          {anime.genres.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space.sm }}
            >
              {anime.genres.map((genre) => (
                <Chip
                  key={genre}
                  label={genre}
                  onPress={() =>
                    router.push({ pathname: "/(tabs)/kesfet", params: { tur: genre } })
                  }
                />
              ))}
            </ScrollView>
          ) : null}

          <View style={{ flexDirection: "row", gap: space.sm }}>
            {anime.trailerSite === "youtube" && anime.trailerId ? (
              <Button
                label="Fragman"
                variant="outline"
                icon={<Play size={15} color={palette.foreground} />}
                onPress={() =>
                  void Linking.openURL(`https://www.youtube.com/watch?v=${anime.trailerId}`).catch(
                    () => undefined,
                  )
                }
                style={{ flex: 1 }}
              />
            ) : null}
            <Button
              label="Paylaş"
              variant="outline"
              icon={<Share2 size={15} color={palette.foreground} />}
              onPress={() =>
                void Share.share({
                  message: `${anime.title} · SerialAnime\n${getBaseUrl()}/anime/${anime.slug}`,
                }).catch(() => undefined)
              }
              style={{ flex: 1 }}
            />
          </View>

          {anime.synopsisTr || anime.synopsis ? (
            <View style={{ gap: space.xs }}>
              <Txt size={13.5} style={{ lineHeight: 21 }} numberOfLines={expanded ? undefined : 4}>
                {(anime.synopsisTr ?? anime.synopsis ?? "").replace(/<[^>]+>/g, "")}
              </Txt>
              <Touch onPress={() => setExpanded((value) => !value)} scaleOnPress={false}>
                <Txt size={12.5} weight="semibold" tone="primary">
                  {expanded ? "Daha az" : "Devamını oku"}
                </Txt>
              </Touch>
            </View>
          ) : null}

          <Card padded={false}>
            <InfoRow label="Yayın" value={[fmtDate(anime.startDate), fmtDate(anime.endDate)].filter(Boolean).join(" – ") || "—"} />
            <Divider />
            <InfoRow label="Süre" value={anime.durationMin ? `${anime.durationMin} dk / bölüm` : "—"} />
            <Divider />
            <InfoRow label="Stüdyo" value={anime.studios?.[0]?.name ?? "—"} />
            <Divider />
            <InfoRow label="Popülerlik" value={anime.popularity ? String(anime.popularity) : "—"} />
          </Card>

          {data?.resume && !data.resume.completed && data.resume.positionSec > 5 ? (
            <Card style={{ gap: space.xs }}>
              <Txt size={12.5} weight="semibold">
                {data.resume.episodeNumber}. bölümde kalmışsın
              </Txt>
              <Txt size={12} tone="muted">
                {Math.floor(data.resume.positionSec / 60)}. dakikadan devam edebilirsin.
              </Txt>
            </Card>
          ) : null}

          {data?.episodeGroups?.length ? (
            <View style={{ gap: space.md }}>
              <Txt weight="semibold" size={17}>
                Bölümler
              </Txt>
              {data.episodeGroups.map((group) => (
                <View key={group.label} style={{ gap: space.sm }}>
                  <Txt size={12} tone="muted">
                    {group.label}
                  </Txt>
                  <View style={styles.episodeGrid}>
                    {group.episodes.map((episode) => {
                      const isWatched = episode <= watched;
                      return (
                        <Touch
                          key={episode}
                          onPress={() => router.push(`/izle/${anime.id}/${episode}`)}
                          style={{ width: isTV ? 78 : 56 }}
                          accessibilityLabel={`${episode}. bölüm`}
                        >
                          <View
                            style={[
                              styles.episodeTile,
                              {
                                borderColor: isWatched ? palette.primary : palette.border,
                                backgroundColor: isWatched ? palette.accent : palette.card,
                              },
                            ]}
                          >
                            {isWatched ? (
                              <Check size={11} color={palette.accentForeground} />
                            ) : null}
                            <Txt
                              size={13}
                              weight={isWatched ? "semibold" : "medium"}
                              style={{ color: isWatched ? palette.accentForeground : palette.foreground }}
                            >
                              {episode}
                            </Txt>
                          </View>
                        </Touch>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <CommentsSection animeId={anime.id} />

          {data?.similar?.length ? (
            <View style={{ gap: space.md }}>
              <Txt weight="semibold" size={17}>
                Benzer animeler
              </Txt>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: space.md }}
              >
                {data.similar.map((item) => (
                  <PosterCard
                    key={item.id}
                    item={item}
                    width={112}
                    onPress={() => router.replace(`/anime/${item.id}`)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Touch
        onPress={() => router.back()}
        accessibilityLabel="Geri"
        style={{ position: "absolute", top: insets.top + space.sm, left: space.lg }}
      >
        <View style={[styles.backButton, { backgroundColor: "rgba(8,8,12,0.55)" }]}>
          <ArrowLeft size={18} color="#ffffff" />
        </View>
      </Touch>

      <AppSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Listem">
        <View style={{ gap: space.lg, paddingBottom: space.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {STATUSES.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.label}
                active={library?.status === entry.id}
                onPress={() => updateLibrary({ status: entry.id })}
              />
            ))}
          </View>

          <View style={{ gap: space.sm }}>
            <Txt size={12.5} weight="semibold" tone="muted">
              Puanın
            </Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {RATINGS.map((value) => (
                <Chip
                  key={value}
                  label={`${value}`}
                  active={library?.rating === value}
                  onPress={() => updateLibrary({ rating: library?.rating === value ? null : value })}
                />
              ))}
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              label={`${watched} bölüm izlendi`}
              variant="outline"
              onPress={() =>
                updateLibrary({
                  episodesWatched: Math.min(watched + 1, anime.episodes ?? watched + 1),
                })
              }
              style={{ flex: 1 }}
            />
            <Button
              label="Sıfırla"
              variant="ghost"
              onPress={() => updateLibrary({ episodesWatched: 0 })}
            />
          </View>

          <Button
            label="Kaydet"
            onPress={() => setSheetOpen(false)}
            loading={busy}
            full
          />
        </View>
      </AppSheet>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Txt size={12.5} tone="muted">
        {label}
      </Txt>
      <Txt size={12.5} weight="medium" numberOfLines={2} style={{ flex: 1, textAlign: "right" }}>
        {value}
      </Txt>
    </View>
  );
}

function IconAction({
  icon,
  label,
  active,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Touch onPress={onPress} accessibilityLabel={label} style={{ flex: 1 }}>
      <View
        style={[
          styles.iconAction,
          {
            borderColor: active ? palette.primary : palette.border,
            backgroundColor: active ? palette.accent : palette.card,
          },
        ]}
      >
        {icon}
        <Txt size={12} weight="medium">
          {label}
        </Txt>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  cover: { width: 96, height: 144, borderRadius: radius.card, backgroundColor: "#111" },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.lg,
    minHeight: 44,
  },
  episodeGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  episodeTile: {
    height: 44,
    borderRadius: radius.field,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  iconAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 40,
    borderRadius: radius.field,
    borderWidth: 1,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
});
