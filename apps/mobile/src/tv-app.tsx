import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, Info, Play, RefreshCw, Search } from "lucide-react-native";
import { api, mediaUrl } from "./api";
import { fmtEpisodes, fmtScore, fmtSeason } from "./format";
import { PlayerView } from "./player-view";
import { usePalette, useRemote, useSession } from "./state";
import { font, space } from "./theme";
import { Pressable, TvLoading } from "./tv-kit";
import { TvPairingScreen } from "./tv-pairing";
import { TvSearch } from "./tv-search";
import type { AnimeCard, HomeResponse, TitleResponse } from "./types";

/**
 * Android TV yüzeyi.
 *
 * Telefon uygulamasıyla aynı APK: uygulama TV'de açıldığını (`uiMode === "tv"`) anlar ve
 * doğrudan buraya girer. Telefondaki sekmeli düzen TV'de kullanılmaz; burada kumanda ile
 * gezilen, yatay raflı, büyük tipografili bir arayüz vardır (Netflix / Prime Video düzeni).
 *
 * İlk açılışta oturum yoktur: TV, telefonla eşleştirme ekranını açar. Ekranda tek kullanımlık
 * QR ve 6 haneli kod görünür; telefonundan onaylanınca oturum bu cihaza devredilir ve TV
 * kaldığı yerden devam eder. Tema sitenin paletidir: koyu zemin, tek vurgu rengi, sakin
 * yüzeyler — TV'de parlaklık düşük olduğu için kartlar degradeyle değil tek renkle çizilir.
 */

type TvView =
  | { kind: "home" }
  | { kind: "detail"; id: number }
  | { kind: "search" }
  | { kind: "player"; id: number; episode: number };

export function TvRoot() {
  const palette = usePalette();
  const { status } = useSession();

  if (status === "loading") {
    return (
      <View style={[styles.splash, { backgroundColor: palette.background }]}>
        <Image
          source={require("../assets/logo.png")}
          style={styles.splashLogo}
          contentFit="contain"
        />
        <ActivityIndicator color={palette.primary} />
      </View>
    );
  }

  return status === "auth" ? <TvShell /> : <TvPairingScreen />;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
/*  Kabuk                                                                     */
/* -------------------------------------------------------------------------- */

function TvShell() {
  const palette = usePalette();
  const { user, signOut, refresh } = useSession();
  const [view, setView] = useState<TvView>({ kind: "home" });
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  if (view.kind === "player") {
    return (
      <PlayerView
        animeId={view.id}
        episode={view.episode}
        tv
        onClose={() => setView({ kind: "detail", id: view.id })}
        onChangeEpisode={(next) => setView({ kind: "player", id: view.id, episode: next })}
        onOpenDetail={() => setView({ kind: "detail", id: view.id })}
      />
    );
  }

  return (
    <View style={[styles.shell, { backgroundColor: palette.background }]}>
      <View style={styles.topBar}>
        <Image source={require("../assets/logo.png")} style={styles.topLogo} contentFit="contain" />
        <Text style={styles.topBrand}>SerialAnime</Text>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => setView({ kind: "search" })}
          style={({ pressed }) => [
            styles.topButton,
            view.kind === "search" && { backgroundColor: "rgba(255,255,255,0.16)" },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Search size={16} color="#ffffff" />
          <Text style={styles.topButtonText}>Ara</Text>
        </Pressable>
        <Pressable
          onPress={() => setView({ kind: "home" })}
          style={({ pressed }) => [
            styles.topButton,
            view.kind === "home" && { backgroundColor: "rgba(255,255,255,0.16)" },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.topButtonText}>Ana Sayfa</Text>
        </Pressable>
        <Text style={styles.clock}>
          {String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")}
        </Text>
        <Pressable
          onPress={() => void refresh(true)}
          style={({ pressed }) => [pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.userName}>{user?.username ?? user?.name ?? ""}</Text>
        </Pressable>
        <Pressable
          onPress={() => void signOut()}
          style={({ pressed }) => [styles.topButton, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.topButtonText}>Çıkış</Text>
        </Pressable>
      </View>

      {view.kind === "home" ? (
        <TvHome
          onOpen={(id) => setView({ kind: "detail", id })}
          onPlay={(id, episode) => setView({ kind: "player", id, episode })}
        />
      ) : view.kind === "detail" ? (
        <TvDetail
          id={view.id}
          onBack={() => setView({ kind: "home" })}
          onPlay={(episode) => setView({ kind: "player", id: view.id, episode })}
          onOpen={(id) => setView({ kind: "detail", id })}
        />
      ) : (
        <TvSearch
          onBack={() => setView({ kind: "home" })}
          onOpen={(id) => setView({ kind: "detail", id })}
          onPlay={(id, episode) => setView({ kind: "player", id, episode })}
        />
      )}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*  Ana ekran                                                                 */
/* -------------------------------------------------------------------------- */

function TvHome({
  onOpen,
  onPlay,
}: {
  onOpen: (id: number) => void;
  onPlay: (id: number, episode: number) => void;
}) {
  const palette = usePalette();
  const { data, loading, error, reload } = useRemote<HomeResponse>("/api/app/home");
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const spotlights = data?.spotlights ?? [];
  const spotlight = spotlights[spotlightIndex] ?? spotlights[0] ?? null;
  const rails = data?.rails ?? [];
  const resume = data?.continueWatching?.[0] ?? null;
  const heroImage = mediaUrl(spotlight?.bannerUrl ?? spotlight?.coverUrl ?? null);

  if (loading && !data) {
    return <TvLoading label="Katalog yükleniyor…" />;
  }

  if (!data || spotlights.length === 0) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.emptyTitle}>Katalog yüklenemedi</Text>
        <Text style={styles.emptyText}>{error ?? "Sunucuya ulaşılamadı."}</Text>
        <Pressable onPress={() => void reload()} style={styles.primaryButton} hasTVPreferredFocus>
          <RefreshCw size={16} color="#0a0a0c" />
          <Text style={styles.primaryButtonText}>Yeniden dene</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: space.xxxl }}
    >
      <View style={styles.hero}>
        {heroImage ? (
          <Image
            source={{ uri: heroImage }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={220}
          />
        ) : null}
        <LinearGradient
          colors={["rgba(6,7,9,0.15)", "rgba(6,7,9,0.55)", "rgba(6,7,9,0.92)", "#050608"]}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={["rgba(6,7,9,0.9)", "transparent"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 0.7, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.heroContent}>
          <Text style={styles.heroKicker}>
            {spotlight.status === "RELEASING" ? "YAYINDA" : "ÖNE ÇIKAN"}
            {spotlight.seasonYear ? ` · ${spotlight.seasonYear}` : ""}
          </Text>
          <Text style={styles.heroTitle} numberOfLines={2}>
            {spotlight.title}
          </Text>
          <View style={styles.heroMeta}>
            {spotlight.averageScore ? (
              <>
                <Text style={styles.heroScore}>★ {fmtScore(spotlight.averageScore)}</Text>
                <Text style={styles.heroDot}>·</Text>
              </>
            ) : null}
            <Text style={styles.heroMetaText}>
              {fmtEpisodes(spotlight.episodes, spotlight.status)}
            </Text>
            {spotlight.format ? (
              <>
                <Text style={styles.heroDot}>·</Text>
                <Text style={styles.heroMetaText}>{spotlight.format}</Text>
              </>
            ) : null}
            {spotlight.genres.length > 0 ? (
              <>
                <Text style={styles.heroDot}>·</Text>
                <Text style={styles.heroMetaText}>{spotlight.genres.slice(0, 3).join(" • ")}</Text>
              </>
            ) : null}
          </View>
          <Text style={styles.heroSynopsis} numberOfLines={3}>
            {spotlight.synopsis ?? "Özet bulunmuyor."}
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              hasTVPreferredFocus
              onPress={() => onPlay(spotlight.id, 1)}
              style={({ pressed, focused }) => [
                styles.playButton,
                (pressed || focused) && styles.playButtonActive,
              ]}
            >
              <Play size={20} color="#0a0a0c" fill="#0a0a0c" />
              <Text style={styles.playButtonText}>{resume ? "Devam et" : "Oynat"}</Text>
            </Pressable>
            <Pressable
              onPress={() => onOpen(spotlight.id)}
              style={({ pressed, focused }) => [
                styles.ghostButton,
                (pressed || focused) && styles.ghostButtonActive,
              ]}
            >
              <Info size={18} color="#ffffff" />
              <Text style={styles.ghostButtonText}>Bilgiler</Text>
            </Pressable>
            {resume && resume.id === spotlight.id ? null : null}
          </View>

          {resume ? (
            <Pressable
              onPress={() => onPlay(resume.id, resume.episodeNumber)}
              style={({ pressed, focused }) => [
                styles.resumeChip,
                (pressed || focused) && { borderColor: "#ffffff" },
              ]}
            >
              <View style={[styles.resumeDot, { backgroundColor: palette.primary }]} />
              <Text style={styles.resumeText}>
                {resume.title} · {resume.episodeNumber}. bölüm · %{Math.round(resume.percent)}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {spotlights.length > 1 ? (
          <View style={styles.heroDots}>
            {spotlights.map((item, index) => (
              <Pressable
                key={item.id}
                accessibilityLabel={item.title}
                onPress={() => setSpotlightIndex(index)}
                style={[
                  styles.heroDotItem,
                  index === spotlightIndex && { width: 26, backgroundColor: "#ffffff" },
                ]}
              />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.rails}>
        {data.continueWatching.length > 0 ? (
          <TvRail title="Kaldığın yer" hint="Devam etmek için seç">
            {data.continueWatching.map((item) => (
              <TvContinueCard
                key={`${item.id}-${item.episodeNumber}`}
                item={item}
                onPress={() => onPlay(item.id, item.episodeNumber)}
              />
            ))}
          </TvRail>
        ) : null}

        {rails.map((rail) => (
          <TvRail key={rail.id} title={rail.title} hint={rail.hint}>
            {rail.items.map((item) => (
              <TvPoster key={item.id} item={item} onPress={() => onOpen(item.id)} />
            ))}
          </TvRail>
        ))}
      </View>
    </ScrollView>
  );
}

function TvRail({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string | null;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.rail}>
      <View style={styles.railHead}>
        <Text style={styles.railTitle}>{title}</Text>
        {hint ? <Text style={styles.railHint}>{hint}</Text> : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railRow}
        decelerationRate="fast"
      >
        {children}
      </ScrollView>
    </View>
  );
}

function TvPoster({
  item,
  onPress,
  width = 168,
}: {
  item: AnimeCard;
  onPress: () => void;
  width?: number;
}) {
  const [focused, setFocused] = useState(false);
  const cover = mediaUrl(item.coverUrl);
  const height = Math.round(width * 1.5);

  return (
    <Pressable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.posterCard,
        { width },
        (focused || pressed) && styles.posterCardFocused,
      ]}
    >
      <View style={[styles.posterImage, { width, height }]}>
        {cover ? (
          <Image
            source={{ uri: cover }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
          />
        ) : (
          <Text style={styles.posterFallback} numberOfLines={3}>
            {item.title}
          </Text>
        )}
        {item.averageScore ? (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>★ {fmtScore(item.averageScore)}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.posterTitle, focused && { color: "#ffffff" }]} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.posterMeta} numberOfLines={1}>
        {[item.format, item.seasonYear ? String(item.seasonYear) : null]
          .filter(Boolean)
          .join(" · ") || fmtEpisodes(item.episodes, null)}
      </Text>
    </Pressable>
  );
}

function TvContinueCard({
  item,
  onPress,
}: {
  item: HomeResponse["continueWatching"][number];
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const width = 300;
  const cover = mediaUrl(item.coverUrl);

  return (
    <Pressable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.continueCard,
        { width },
        (focused || pressed) && styles.posterCardFocused,
      ]}
    >
      <View style={[styles.continueImage, { width }]}>
        {cover ? (
          <Image
            source={{ uri: cover }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
          />
        ) : null}
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.9)"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.continuePlay}>
          <Play size={18} color="#ffffff" fill="#ffffff" />
        </View>
        <View style={styles.continueMeta}>
          <Text style={styles.continueTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.continueSub}>
            {item.episodeNumber}. bölüm · {Math.round(item.percent)}%
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(2, Math.min(100, item.percent))}%` as `${number}%` },
              ]}
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/*  Detay                                                                     */
/* -------------------------------------------------------------------------- */

function TvDetail({
  id,
  onBack,
  onPlay,
  onOpen,
}: {
  id: number;
  onBack: () => void;
  onPlay: (episode: number) => void;
  onOpen: (id: number) => void;
}) {
  const palette = usePalette();
  const { data, loading, error, reload } = useRemote<TitleResponse>(`/api/app/title/${id}`);
  const anime = data?.anime;
  const [selected, setSelected] = useState<number | null>(null);

  const startEpisode = useMemo(() => {
    if (!data) return 1;
    if (data.resume && !data.resume.completed && data.resume.positionSec > 5)
      return data.resume.episodeNumber;
    if (data.library?.episodesWatched) return data.library.episodesWatched + 1;
    return 1;
  }, [data]);

  useEffect(() => {
    setSelected(startEpisode);
  }, [startEpisode]);

  if (loading && !data) return <TvLoading label="Başlık yükleniyor…" />;

  if (!anime) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.emptyTitle}>Başlık açılamadı</Text>
        <Text style={styles.emptyText}>{error ?? "Bu içerik bulunamadı."}</Text>
        <Pressable onPress={onBack} style={styles.primaryButton} hasTVPreferredFocus>
          <ChevronLeft size={16} color="#0a0a0c" />
          <Text style={styles.primaryButtonText}>Geri</Text>
        </Pressable>
        <Pressable onPress={() => void reload()} style={styles.ghostButton}>
          <RefreshCw size={15} color="#ffffff" />
          <Text style={styles.ghostButtonText}>Yeniden dene</Text>
        </Pressable>
      </View>
    );
  }

  const total = anime.episodes ?? 0;
  const episode = selected ?? startEpisode;
  const genres = anime.genres.slice(0, 6);
  const detailImage = mediaUrl(anime.bannerUrl ?? anime.coverUrl);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: space.xxxl }}
    >
      <View style={styles.detailHero}>
        {detailImage ? (
          <Image
            source={{ uri: detailImage }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
          />
        ) : null}
        <LinearGradient
          colors={["rgba(5,6,8,0.55)", "rgba(5,6,8,0.86)", "#050608"]}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.detailBody}>
          <Pressable
            onPress={onBack}
            style={({ focused, pressed }) => [
              styles.backPill,
              (focused || pressed) && { borderColor: "#ffffff" },
            ]}
          >
            <ChevronLeft size={16} color="#ffffff" />
            <Text style={styles.backText}>Geri</Text>
          </Pressable>

          <Text style={styles.detailTitle} numberOfLines={2}>
            {anime.title}
          </Text>
          {anime.titleRomaji && anime.titleRomaji !== anime.title ? (
            <Text style={styles.detailAlt} numberOfLines={1}>
              {anime.titleRomaji}
            </Text>
          ) : null}

          <View style={styles.heroMeta}>
            {anime.averageScore ? (
              <>
                <Text style={styles.heroScore}>★ {fmtScore(anime.averageScore)}</Text>
                <Text style={styles.heroDot}>·</Text>
              </>
            ) : null}
            <Text style={styles.heroMetaText}>{fmtEpisodes(anime.episodes, anime.status)}</Text>
            {fmtSeason(anime.season, anime.seasonYear) ? (
              <>
                <Text style={styles.heroDot}>·</Text>
                <Text style={styles.heroMetaText}>{fmtSeason(anime.season, anime.seasonYear)}</Text>
              </>
            ) : null}
            {anime.durationMin ? (
              <>
                <Text style={styles.heroDot}>·</Text>
                <Text style={styles.heroMetaText}>{anime.durationMin} dk</Text>
              </>
            ) : null}
            {anime.isAdult ? <Text style={styles.adultBadge}>18+</Text> : null}
          </View>

          <Text style={styles.detailSynopsis} numberOfLines={5}>
            {anime.synopsisTr || anime.synopsis || "Özet bulunmuyor."}
          </Text>

          <View style={styles.genreRow}>
            {genres.map((genre) => (
              <View key={genre} style={styles.genreChip}>
                <Text style={styles.genreText}>{genre}</Text>
              </View>
            ))}
          </View>

          <View style={styles.heroActions}>
            <Pressable
              hasTVPreferredFocus
              onPress={() => onPlay(episode)}
              style={({ focused, pressed }) => [
                styles.playButton,
                (focused || pressed) && styles.playButtonActive,
              ]}
            >
              <Play size={20} color="#0a0a0c" fill="#0a0a0c" />
              <Text style={styles.playButtonText}>
                {episode === 1 ? "1. bölümü oynat" : `${episode}. bölümden devam et`}
              </Text>
            </Pressable>
          </View>

          {anime.studios.length > 0 ? (
            <Text style={styles.studioText}>
              Stüdyo: {anime.studios.map((studio) => studio.name).join(", ")}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.detailSections}>
        {total > 0 ? (
          <View style={styles.rail}>
            <View style={styles.railHead}>
              <Text style={styles.railTitle}>Bölümler</Text>
              <Text style={styles.railHint}>{total} bölüm · kumandayla seç</Text>
            </View>
            <View style={styles.episodeGrid}>
              {Array.from({ length: total }).map((_, index) => {
                const number = index + 1;
                const progress = data?.progress?.[number];
                const active = number === episode;
                return (
                  <Pressable
                    key={number}
                    onPress={() => setSelected(number)}
                    onFocus={() => setSelected(number)}
                    onLongPress={() => onPlay(number)}
                    style={({ focused, pressed }) => [
                      styles.episodeTile,
                      {
                        borderColor: active ? palette.primary : "rgba(255,255,255,0.14)",
                        backgroundColor: active
                          ? "rgba(255,255,255,0.1)"
                          : "rgba(255,255,255,0.03)",
                      },
                      (focused || pressed) && { borderColor: "#ffffff" },
                    ]}
                  >
                    <Text style={[styles.episodeNumber, active && { color: "#ffffff" }]}>
                      {number}
                    </Text>
                    {progress ? (
                      <View style={styles.episodeProgress}>
                        <View
                          style={[
                            styles.episodeProgressFill,
                            {
                              width:
                                `${Math.max(3, Math.min(100, progress.percent))}%` as `${number}%`,
                              backgroundColor: palette.primary,
                            },
                          ]}
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => onPlay(episode)}
              style={({ focused, pressed }) => [
                styles.primaryButton,
                { alignSelf: "flex-start", marginTop: space.md },
                (focused || pressed) && styles.playButtonActive,
              ]}
            >
              <Play size={18} color="#0a0a0c" fill="#0a0a0c" />
              <Text style={styles.primaryButtonText}>{episode}. bölümü oynat</Text>
            </Pressable>
          </View>
        ) : null}

        {data?.similar?.length ? (
          <TvRail title="Benzer animeler" hint="Bu başlığı sevenler">
            {data.similar.map((item) => (
              <TvPoster key={item.id} item={item} onPress={() => onOpen(item.id)} />
            ))}
          </TvRail>
        ) : null}
      </View>
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl },
  splashLogo: { width: 120, height: 120 },

  /* Kabuk */
  shell: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: 40,
    paddingTop: 24,
    paddingBottom: 12,
    zIndex: 20,
  },
  topLogo: { width: 34, height: 34, borderRadius: 9 },
  topBrand: { color: "#ffffff", fontFamily: font.bold, fontSize: 17, letterSpacing: -0.4 },
  topButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 38,
    paddingHorizontal: space.md,
    borderRadius: 10,
  },
  topButtonText: { color: "#ffffff", fontFamily: font.medium, fontSize: 13 },
  clock: {
    color: "rgba(255,255,255,0.5)",
    fontFamily: font.medium,
    fontSize: 12.5,
    marginLeft: space.sm,
  },
  userName: { color: "rgba(255,255,255,0.75)", fontFamily: font.medium, fontSize: 12.5 },

  /* Vitrin */
  hero: { height: 640, justifyContent: "flex-end" },
  heroContent: { paddingHorizontal: 64, paddingBottom: 40, gap: space.md, maxWidth: 900 },
  heroKicker: {
    color: "#ffffff",
    fontFamily: font.semibold,
    fontSize: 11.5,
    letterSpacing: 2.4,
    opacity: 0.75,
  },
  heroTitle: {
    color: "#ffffff",
    fontFamily: font.bold,
    fontSize: 56,
    letterSpacing: -2,
    lineHeight: 62,
  },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  heroScore: { color: "#f5c451", fontFamily: font.semibold, fontSize: 14 },
  heroDot: { color: "rgba(255,255,255,0.35)", fontSize: 13 },
  heroMetaText: { color: "rgba(255,255,255,0.66)", fontFamily: font.medium, fontSize: 13.5 },
  adultBadge: {
    color: "#ffffff",
    fontFamily: font.semibold,
    fontSize: 10.5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  heroSynopsis: {
    color: "rgba(255,255,255,0.62)",
    fontFamily: font.regular,
    fontSize: 15.5,
    lineHeight: 24,
    maxWidth: 720,
  },
  heroActions: { flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.sm },
  playButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    height: 50,
    paddingHorizontal: 26,
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  playButtonActive: { transform: [{ scale: 1.04 }] },
  playButtonText: { color: "#0a0a0c", fontFamily: font.semibold, fontSize: 15.5 },
  ghostButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    height: 50,
    paddingHorizontal: 22,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  ghostButtonActive: { backgroundColor: "rgba(255,255,255,0.24)", borderColor: "#ffffff" },
  ghostButtonText: { color: "#ffffff", fontFamily: font.semibold, fontSize: 14.5 },
  resumeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    alignSelf: "flex-start",
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  resumeDot: { width: 6, height: 6, borderRadius: 3 },
  resumeText: { color: "rgba(255,255,255,0.8)", fontFamily: font.medium, fontSize: 12 },
  heroDots: { position: "absolute", right: 64, bottom: 48, flexDirection: "row", gap: 8 },
  heroDotItem: { width: 8, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.4)" },

  /* Raflar */
  rails: { paddingTop: space.md, gap: 8 },
  rail: { marginBottom: space.lg },
  railHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.md,
    paddingHorizontal: 64,
    marginBottom: space.md,
  },
  railTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 20, letterSpacing: -0.5 },
  railHint: { color: "rgba(255,255,255,0.4)", fontFamily: font.regular, fontSize: 12.5 },
  railRow: { gap: space.md, paddingHorizontal: 64, paddingVertical: space.xs },
  posterCard: { gap: 6, padding: 6, borderRadius: 14 },
  posterCardFocused: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  posterImage: {
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  posterFallback: {
    color: "rgba(255,255,255,0.6)",
    fontFamily: font.medium,
    fontSize: 12.5,
    textAlign: "center",
    padding: space.sm,
  },
  scoreBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  scoreText: { color: "#f5c451", fontFamily: font.semibold, fontSize: 10.5 },
  posterTitle: {
    color: "rgba(255,255,255,0.88)",
    fontFamily: font.medium,
    fontSize: 13.5,
    marginTop: 2,
  },
  posterMeta: { color: "rgba(255,255,255,0.4)", fontFamily: font.regular, fontSize: 11.5 },

  continueCard: { padding: 6, borderRadius: 14 },
  continueImage: { height: 168, borderRadius: 10, overflow: "hidden", justifyContent: "flex-end" },
  continuePlay: {
    position: "absolute",
    top: "38%",
    alignSelf: "center",
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
  },
  continueMeta: { padding: space.md, gap: 2 },
  continueTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 14 },
  continueSub: { color: "rgba(255,255,255,0.6)", fontFamily: font.regular, fontSize: 11.5 },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.24)",
    marginTop: 6,
  },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: "#ffffff" },

  /* Detay */
  detailHero: { minHeight: 640, justifyContent: "flex-end" },
  detailBody: { paddingHorizontal: 64, paddingBottom: 32, gap: space.md, maxWidth: 980 },
  backPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: space.md,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    marginBottom: space.sm,
  },
  backText: { color: "#ffffff", fontFamily: font.medium, fontSize: 12.5 },
  detailTitle: {
    color: "#ffffff",
    fontFamily: font.bold,
    fontSize: 44,
    letterSpacing: -1.4,
    lineHeight: 50,
  },
  detailAlt: { color: "rgba(255,255,255,0.42)", fontFamily: font.regular, fontSize: 14 },
  detailSynopsis: {
    color: "rgba(255,255,255,0.66)",
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 23,
    maxWidth: 760,
  },
  genreRow: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  genreChip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    paddingHorizontal: space.md,
    paddingVertical: 5,
  },
  genreText: { color: "rgba(255,255,255,0.72)", fontFamily: font.medium, fontSize: 12 },
  studioText: { color: "rgba(255,255,255,0.4)", fontFamily: font.regular, fontSize: 12 },

  detailSections: { paddingTop: space.md },
  episodeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    paddingHorizontal: 64,
  },
  episodeTile: {
    width: 64,
    height: 56,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 4,
  },
  episodeNumber: { color: "rgba(255,255,255,0.7)", fontFamily: font.medium, fontSize: 14 },
  episodeProgress: {
    width: 30,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginTop: 5,
    overflow: "hidden",
  },
  episodeProgressFill: { height: 2.5, borderRadius: 2 },

  /* Durumlar */
  emptyRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    padding: 64,
  },
  emptyTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 22 },
  emptyText: {
    color: "rgba(255,255,255,0.5)",
    fontFamily: font.regular,
    fontSize: 14,
    textAlign: "center",
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  primaryButtonText: { color: "#0a0a0c", fontFamily: font.semibold, fontSize: 14 },
});
