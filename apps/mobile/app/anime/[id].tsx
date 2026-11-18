import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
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
            <EpisodeList
              animeId={anime.id}
              groups={data.episodeGroups}
              watched={watched}
              watchedEpisodes={data.watchedEpisodes ?? []}
              resumeEpisode={
                data.resume && !data.resume.completed ? data.resume.episodeNumber : null
              }
              progress={data.progress ?? {}}
              airDates={data.airDates ?? {}}
              media={data.episodeMedia ?? {}}
              posterUrl={anime.bannerUrl ?? anime.coverUrl}
              posterColor={anime.coverColor}
              onOpen={(episode) => router.push(`/izle/${anime.id}/${episode}`)}
            />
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

/**
 * Bölüm listesi — sitenin `EpisodeGrid` bileşeninin native karşılığı.
 *
 * Sezon sekmeleri (13'lük yayın blokları), bölüm aralıkları ve alt alta kartlar: her kartta
 * kendine özgü kapak (yoksa afiş), bölüm adı, yayın tarihi, izlendi işareti ve yarım kalan
 * bölümlerde ilerleme çubuğu bulunur. Tek ekranda en fazla 30 bölüm listelenir.
 */
const EPISODES_PER_PAGE = 30;

function EpisodeList({
  animeId,
  groups,
  watched,
  watchedEpisodes,
  resumeEpisode,
  progress,
  airDates,
  media,
  posterUrl,
  posterColor,
  onOpen,
}: {
  animeId: number;
  groups: { label: string; episodes: number[]; pages: { label: string; episodes: number[] }[] }[];
  watched: number;
  watchedEpisodes: number[];
  resumeEpisode: number | null;
  progress: Record<number, { percent: number; completed: boolean }>;
  airDates: Record<number, string>;
  media: Record<number, { stillUrl?: string | null; title?: string | null; overview?: string | null }>;
  posterUrl: string | null;
  posterColor: string | null;
  onOpen: (episode: number) => void;
}) {
  const palette = usePalette();
  const [seasonIndex, setSeasonIndex] = useState(() =>
    Math.max(
      0,
      groups.findIndex(
        (group) => resumeEpisode !== null && group.episodes.includes(resumeEpisode),
      ),
    ),
  );
  const [pageIndex, setPageIndex] = useState(0);

  const season = groups[seasonIndex] ?? groups[0];
  const page = season?.pages[pageIndex] ?? season?.pages[0];
  const completed = new Set(watchedEpisodes);
  const watchedInSeason =
    season?.episodes.filter(
      (episode) => (progress[episode]?.completed ?? false) || completed.has(episode),
    ).length ?? 0;
  const poster = mediaUrl(posterUrl);

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
        <Txt weight="semibold" size={17} style={{ flex: 1 }}>
          Bölümler
        </Txt>
        <Txt size={11.5} tone="muted">
          {(groups.flatMap((group) => group.episodes).length || 0)} bölüm · {groups.length} sezon
        </Txt>
      </View>

      {groups.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm }}
        >
          {groups.map((group, index) => (
            <Chip
              key={group.label}
              label={`${group.label} · ${group.episodes.length}`}
              active={index === seasonIndex}
              onPress={() => {
                setSeasonIndex(index);
                setPageIndex(0);
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      {season && season.pages.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.xs }}
        >
          {season.pages.map((range, index) => (
            <Touch
              key={range.label}
              onPress={() => setPageIndex(index)}
              accessibilityLabel={`${range.label} bölümleri`}
              scaleOnPress={false}
            >
              <View
                style={[
                  styles.pageChip,
                  {
                    borderColor: index === pageIndex ? palette.primary : palette.border,
                    backgroundColor: index === pageIndex ? palette.accent : "transparent",
                  },
                ]}
              >
                <Txt
                  size={11.5}
                  weight="semibold"
                  style={{ color: index === pageIndex ? palette.accentForeground : palette.mutedForeground }}
                >
                  {range.label}
                </Txt>
              </View>
            </Touch>
          ))}
        </ScrollView>
      ) : null}

      {watchedInSeason > 0 ? (
        <Txt size={11} tone="muted">
          {watchedInSeason} / {season?.episodes.length ?? 0} bölüm izlendi
        </Txt>
      ) : null}

      <View style={{ gap: space.sm }}>
        {season?.pages.length === 0 || page === undefined ? (
          <Txt size={12.5} tone="muted">
            Bölüm bilgisi henüz eklenmedi.
          </Txt>
        ) : null}
        {(page?.episodes ?? []).slice(0, EPISODES_PER_PAGE).map((episode) => {
          const state = progress[episode];
          const isCompleted = state?.completed ?? (completed.has(episode) || episode <= watched);
          const percent = isCompleted
            ? 100
            : Math.min(99, Math.max(0, Math.round(state?.percent ?? 0)));
          const isCurrent = episode === resumeEpisode;
          const info = media[episode];
          const still = mediaUrl(info?.stillUrl ?? null) ?? poster;
          const airDate = airDates[episode]
            ? new Date(airDates[episode]).toLocaleDateString("tr-TR", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : null;
          const episodeTitle = info?.title?.trim() || null;

          return (
            <Touch
              key={episode}
              onPress={() => onOpen(episode)}
              scaleOnPress={false}
              accessibilityLabel={`${episode}. bölüm${episodeTitle ? `: ${episodeTitle}` : ""}`}
            >
              <View
                style={[
                  styles.episodeCard,
                  {
                    borderColor: isCurrent ? palette.primary : palette.border,
                    backgroundColor: isCurrent ? palette.accent : palette.card,
                  },
                ]}
              >
                <View
                  style={[
                    styles.still,
                    { backgroundColor: posterColor ?? palette.muted },
                  ]}
                >
                  {still ? (
                    <Image source={{ uri: still }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : null}
                  {isCompleted ? (
                    <View style={[styles.checkBadge, { backgroundColor: palette.primary }]}>
                      <Check size={10} color={palette.primaryForeground} strokeWidth={3} />
                    </View>
                  ) : null}
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Txt size={13} weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {episode}. Bölüm
                      {episodeTitle ? <Txt size={12.5}> · {episodeTitle}</Txt> : null}
                    </Txt>
                    {isCurrent ? (
                      <Badge label="Kaldığın yer" tone="primary" />
                    ) : isCompleted ? (
                      <Txt size={10} weight="semibold" tone="muted">
                        İZLENDİ
                      </Txt>
                    ) : null}
                  </View>
                  <Txt size={11} tone="muted" numberOfLines={1}>
                    {isCurrent && percent > 0 && !isCompleted
                      ? `%${percent} izlendi · kaldığın yerden devam et`
                      : airDate
                        ? `Yayın: ${airDate}`
                        : info?.overview?.trim()
                          ? info.overview.replace(/\s+/g, " ")
                          : isCompleted
                            ? "Bu bölümü bitirdin"
                            : "Henüz izlenmedi"}
                  </Txt>
                  {percent > 0 && !isCompleted ? (
                    <View style={[styles.progressTrack, { backgroundColor: palette.surface3 }]}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${percent}%`, backgroundColor: palette.primary },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>

                <ChevronRight size={15} color={palette.mutedForeground} />
              </View>
            </Touch>
          );
        })}
      </View>
      <Txt size={10.5} tone="muted">
        #{animeId} · sezonlar 13 bölümlük yayın bloklarına göre ayrılır.
      </Txt>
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
  pageChip: {
    height: 30,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  episodeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  still: {
    width: 96,
    height: 58,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  checkBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: { height: 3, borderRadius: 2, marginTop: 3, overflow: "hidden" },
  progressFill: { height: 3, borderRadius: 2 },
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
