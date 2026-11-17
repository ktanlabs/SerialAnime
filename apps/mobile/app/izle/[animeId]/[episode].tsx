import { VideoView, useVideoPlayer } from "expo-video";
import * as Haptics from "expo-haptics";
import * as ScreenOrientation from "expo-screen-orientation";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, getToken, mediaUrl } from "../../../src/api";
import { fmtClock } from "../../../src/format";
import { usePalette, useSession, useToast } from "../../../src/state";
import { font, radius, space } from "../../../src/theme";
import { IS_TV } from "../../../src/tv";
import type { StreamResponse, StreamSource, TitleResponse } from "../../../src/types";
import { AppSheet, Txt, Touch } from "../../../src/ui";

/**
 * Oynatıcı — sitenin akış köprüsünün üzerinde, native (ExoPlayer) oynatma.
 *
 * Akış: `/api/player/stream` → önbellekte kaynak varsa anında oynar; yoksa GitHub Actions'ta
 * çözümleme başlar ve uç nokta `202 pending` döner. Oynatıcı "Kaynak aranıyor" gösterip birkaç
 * saniyede bir sorar (web ile aynı davranış). Açılmayan kaynak `/api/player/report` ile bildirilir,
 * listeden düşer; liste biterse sunucu bir sonraki açılışta bölümü yeniden tarar.
 *
 * İzleme ilerlemesi 10 saniyede bir `/api/progress`'e yazılır; bölüm %80'de "izlendi" olur.
 */

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SKIP_SECONDS = 10;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Hoster'ın "sunucu" alanı bazen teknik bir tür adı oluyor (`M3U8Playlist` gibi); oynatıcı
 * şeridinde kullanıcıya teknoloji adı göstermek yerine anlaşılır bir etiket verilir.
 */
function prettyServer(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^(m3u8 ?playlist|m3u8|hls|file|mp4|progressive|dash)$/i.test(trimmed)) return "HLS";
  return trimmed;
}

export default function PlayerScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { status: sessionStatus } = useSession();
  const { toast } = useToast();

  const params = useLocalSearchParams<{ animeId: string; episode: string }>();
  const animeId = Number(params.animeId);
  const episode = Number(params.episode);

  const [meta, setMeta] = useState<TitleResponse["anime"] | null>(null);
  const [sources, setSources] = useState<StreamSource[]>([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [phase, setPhase] = useState<"loading" | "pending" | "ready" | "empty" | "error">("loading");
  const [message, setMessage] = useState<string>("Kaynak aranıyor");
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [sheet, setSheet] = useState<"none" | "sources" | "episodes" | "speed">("none");
  const [intro, setIntro] = useState<{ start: number; end: number } | null>(null);
  const [resumeAt, setResumeAt] = useState<number | null>(null);

  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportedRef = useRef<Set<string>>(new Set());
  const seekStart = useRef<number | null>(null);

  const player = useVideoPlayer(null, (instance) => {
    instance.timeUpdateEventInterval = 0.5;
    instance.loop = false;
  });

  const opacity = useRef(new Animated.Value(1)).current;

  /* ---------------------------------------------------------------- yönlendirme */

  useEffect(() => {
    if (IS_TV) return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );
    return () => {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(
        () => undefined,
      );
    };
  }, []);

  /* ---------------------------------------------------------------- veri */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await api<TitleResponse>(`/api/app/title/${animeId}`).catch(() => null);
      if (cancelled || !data) return;
      setMeta(data.anime);
      if (
        data.resume &&
        data.resume.episodeNumber === episode &&
        !data.resume.completed &&
        data.resume.positionSec > 5
      ) {
        setResumeAt(data.resume.positionSec);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [animeId, episode]);

  useEffect(() => {
    let cancelled = false;
    api<{ intro: { start: number; end: number } | null }>(
      `/api/player/intro?animeId=${animeId}&episode=${episode}`,
    )
      .then((data) => {
        if (!cancelled && data?.intro) setIntro(data.intro);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [animeId, episode]);

  const loadStream = useCallback(async () => {
    setPhase("loading");
    setMessage("Kaynak aranıyor");
    for (let attempt = 0; attempt < 45; attempt += 1) {
      try {
        const data = await api<StreamResponse>(
          `/api/player/stream?animeId=${animeId}&episode=${episode}`,
        );
        if (data.status === "pending") {
          setPhase("pending");
          await sleep((data.retryAfter ?? 4) * 1000);
          continue;
        }
        const list = (data.sources ?? []).filter(Boolean);
        if (list.length > 0) {
          setSources(list);
          setSourceIndex(0);
          setPhase("ready");
          return;
        }
        setPhase("empty");
        setMessage("Bu bölüm için kaynak bulunamadı");
        return;
      } catch (error) {
        const status = (error as { status?: number })?.status;
        const code = (error as { code?: string })?.code;
        if (status === 404 && code === "no_source") {
          setPhase("empty");
          setMessage("Bu bölüm için kaynak bulunamadı");
          return;
        }
        if (status === 202) {
          setPhase("pending");
          await sleep(4000);
          continue;
        }
        setPhase("error");
        setMessage(
          status === 503
            ? "Sunucuda oynatıcı yapılandırılmamış"
            : status === 502
              ? "Kaynak çözücü şu an yanıt vermiyor"
              : "Kaynak alınamadı. Bağlantını kontrol et.",
        );
        return;
      }
    }
    setPhase("error");
    setMessage("Kaynak hazırlanamadı. Tekrar dene.");
  }, [animeId, episode]);

  useEffect(() => {
    void loadStream();
  }, [loadStream]);

  /* ---------------------------------------------------------------- oynatma */

  const activeSource = sources[sourceIndex] ?? null;

  useEffect(() => {
    if (!activeSource) return;
    const url = mediaUrl(activeSource.url);
    if (!url) return;
    let cancelled = false;
    (async () => {
      try {
        /*
         * Medya adresi imzalı proxy'den geliyor ve uzantısız (`/api/player/media?t=...`), bu yüzden
         * ExoPlayer içeriği koklayarak çözmeye çalışıp "None of the available extractors could read
         * the stream" ile düşüyor. Kaynağın türü sunucudan geliyor; oynatıcıya açıkça söylenir.
         */
        await player.replaceAsync({
          uri: url,
          contentType: activeSource.type === "hls" ? "hls" : "progressive",
        });
        if (cancelled) return;
        if (resumeAt) {
          player.currentTime = resumeAt;
          setResumeAt(null);
        }
        player.play();
      } catch {
        // Kaynak açılamadı: bildirilir ve sıradaki denenir.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [player, activeSource, resumeAt]);

  /** Açılmayan kaynağı sunucuya bildirir; sıradaki kaynak varsa ona geçer. */
  const reportAndAdvance = useCallback(async () => {
    if (!activeSource) {
      setPhase("empty");
      setMessage("Hiçbir kaynak açılamadı");
      return;
    }
    const token = new URL(mediaUrl(activeSource.url) ?? "").searchParams.get("t");
    const key = activeSource.url;
    if (token && !reportedRef.current.has(key)) {
      reportedRef.current.add(key);
      await api("/api/player/report", {
        method: "POST",
        body: { animeId, episode, token },
      }).catch(() => undefined);
    }
    if (sourceIndex + 1 < sources.length) {
      setSourceIndex((current) => current + 1);
    } else {
      setPhase("empty");
      setMessage("Kaynaklar açılamadı. Sayfayı yenileyip yeniden dene.");
    }
  }, [activeSource, animeId, episode, sourceIndex, sources.length]);

  // Durum/konum yoklaması (expo-video olayları sürümler arası değişebiliyor: yoklama daha dayanıklı).
  useEffect(() => {
    const timer = setInterval(() => {
      const current = player.currentTime ?? 0;
      const total = player.duration ?? 0;
      setPosition(current);
      setDuration(total);
      setPlaying(Boolean(player.playing));

      if (player.status === "error") void reportAndAdvance();
      if (total > 0 && current >= total - 0.6 && !player.playing) {
        // Bölüm bitti: sıradaki bölüm varsa otomatik geç.
        const totalEpisodes = meta?.episodes ?? 0;
        if (episode < totalEpisodes) {
          router.replace(`/izle/${animeId}/${episode + 1}`);
        }
      }
    }, 500);
    return () => clearInterval(timer);
  }, [player, reportAndAdvance, meta?.episodes, episode, animeId, router]);

  /** İlerlemeyi sunucuya yaz (oturum varsa). */
  const saveProgress = useCallback(
    (force = false) => {
      if (sessionStatus !== "auth" || !getToken()) return;
      const current = player.currentTime ?? 0;
      const total = player.duration ?? 0;
      if (!force && (total < 5 || current < 5)) return;
      void api("/api/progress", {
        method: "PUT",
        body: { animeId, episode, positionSec: Math.floor(current), durationSec: Math.floor(total) },
      }).catch(() => undefined);
    },
    [animeId, episode, player, sessionStatus],
  );

  useEffect(() => {
    if (phase !== "ready") return;
    const timer = setInterval(() => saveProgress(), 10_000);
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") saveProgress(true);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
      saveProgress(true);
    };
  }, [phase, saveProgress]);

  /* ---------------------------------------------------------------- kontroller */

  const showControls = useCallback(() => {
    setControlsVisible(true);
    Animated.timing(opacity, { toValue: 1, duration: 140, useNativeDriver: true }).start();
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (player.playing) {
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(
          ({ finished }) => {
            if (finished) setControlsVisible(false);
          },
        );
      }
    }, 4200);
  }, [opacity, player]);

  useEffect(() => {
    showControls();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [showControls]);

  const togglePlay = () => {
    if (player.playing) player.pause();
    else player.play();
    showControls();
  };

  const seekBy = (seconds: number) => {
    player.seekBy(seconds);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    showControls();
  };

  const seekTo = (seconds: number) => {
    player.currentTime = Math.max(0, Math.min(seconds, duration || seconds));
    showControls();
  };

  // Parlaklık/ses yerine yatay sürükleme ile sarma: parmak izinde en çok istenen hareket.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          seekStart.current = player.currentTime ?? 0;
          showControls();
        },
        onPanResponderMove: (_event, gesture) => {
          if (seekStart.current === null || duration <= 0) return;
          const delta = (gesture.dx / width) * duration;
          setPosition(Math.max(0, Math.min(duration, seekStart.current + delta)));
        },
        onPanResponderRelease: (_event, gesture) => {
          if (seekStart.current === null || duration <= 0) return;
          const delta = (gesture.dx / width) * duration;
          seekTo(seekStart.current + delta);
          seekStart.current = null;
        },
      }),
    [duration, player, showControls, width],
  );

  const lastTap = useRef<{ at: number; x: number }>({ at: 0, x: 0 });
  const handleTap = (x: number) => {
    const now = Date.now();
    const isDouble = now - lastTap.current.at < 280 && Math.abs(x - lastTap.current.x) < 90;
    if (isDouble) {
      if (x < width / 2) seekBy(-SKIP_SECONDS);
      else seekBy(SKIP_SECONDS);
      lastTap.current = { at: 0, x: 0 };
      return;
    }
    lastTap.current = { at: now, x };
    if (controlsVisible) {
      setControlsVisible(false);
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    } else {
      showControls();
    }
  };

  const progressPercent = duration > 0 ? (position / duration) * 100 : 0;
  const totalEpisodes = meta?.episodes ?? 0;
  const showIntroSkip = intro && position > intro.start && position < intro.end - 3;

  const sourcesLabel = activeSource
    ? [activeSource.quality, prettyServer(activeSource.server)].filter(Boolean).join(" · ") ||
      "Kaynak"
    : "Kaynak";

  return (
    <View style={styles.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
        allowsPictureInPicture={false}
      />

      {/* Dokunma alanı: tek dokunuş kontrolleri açar/kapatır, çift dokunuş sarar. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={(event) => handleTap(event.nativeEvent.locationX)}
      />

      {phase !== "ready" ? (
        <View style={styles.stateLayer} pointerEvents="box-none">
          <View style={styles.stateCard}>
            {phase === "loading" || phase === "pending" ? (
              <Loader2 size={22} color="#ffffff" />
            ) : null}
            <Txt size={14} weight="semibold" style={{ color: "#ffffff" }} align="center">
              {message}
            </Txt>
            {phase === "pending" ? (
              <Txt size={12} style={{ color: "rgba(255,255,255,0.62)" }} align="center">
                Bölüm ilk kez açılıyor: kaynaklar hazırlanıyor. Birkaç saniye sürebilir.
              </Txt>
            ) : null}
            {phase === "empty" || phase === "error" ? (
              <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
                <Touch onPress={() => void loadStream()}>
                  <View style={[styles.pill, { backgroundColor: "#ffffff" }]}>
                    <Txt size={13} weight="semibold" style={{ color: "#0b0b0c" }}>
                      Yeniden dene
                    </Txt>
                  </View>
                </Touch>
                <Touch onPress={() => router.back()}>
                  <View style={[styles.pill, { borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" }]}>
                    <Txt size={13} weight="medium" style={{ color: "#ffffff" }}>
                      Geri
                    </Txt>
                  </View>
                </Touch>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <Animated.View
        pointerEvents={controlsVisible ? "box-none" : "none"}
        style={[StyleSheet.absoluteFill, { opacity }]}
      >
        {/* Üst şerit */}
        <View style={[styles.topBar, { paddingTop: insets.top + space.sm }]}>
          <Touch onPress={() => router.back()} accessibilityLabel="Geri">
            <View style={styles.circleButton}>
              <ArrowLeft size={18} color="#ffffff" />
            </View>
          </Touch>
          <View style={{ flex: 1 }}>
            <Txt size={14} weight="semibold" numberOfLines={1} style={{ color: "#ffffff" }}>
              {meta?.title ?? "Bölüm"}
            </Txt>
            <Txt size={11.5} numberOfLines={1} style={{ color: "rgba(255,255,255,0.65)" }}>
              {episode}. bölüm{totalEpisodes ? ` / ${totalEpisodes}` : ""} · {sourcesLabel}
            </Txt>
          </View>
          <Touch onPress={() => setSheet("sources")} accessibilityLabel="Kaynak seç">
            <View style={styles.circleButton}>
              <Layers size={17} color="#ffffff" />
            </View>
          </Touch>
          <Touch onPress={() => setSheet("speed")} accessibilityLabel="Hız">
            <View style={styles.circleButton}>
              <Gauge size={17} color="#ffffff" />
            </View>
          </Touch>
        </View>

        {/* Orta: geri / oynat-durdur / ileri. Kaynak hazır değilken gizlenir ki durum kartıyla üst üste binmesin. */}
        {phase === "ready" ? (
        <View style={styles.centerRow} pointerEvents="box-none">
          <Touch onPress={() => seekBy(-SKIP_SECONDS)} accessibilityLabel="10 saniye geri">
            <View style={styles.sideButton}>
              <RotateCcw size={24} color="#ffffff" />
              <Txt size={10.5} style={{ color: "rgba(255,255,255,0.8)" }}>
                {SKIP_SECONDS}
              </Txt>
            </View>
          </Touch>
          <Touch onPress={togglePlay} accessibilityLabel={playing ? "Duraklat" : "Oynat"}>
            <View style={styles.playButton}>
              {playing ? (
                <Pause size={30} color="#0b0b0c" fill="#0b0b0c" />
              ) : (
                <Play size={30} color="#0b0b0c" fill="#0b0b0c" style={{ marginLeft: 3 }} />
              )}
            </View>
          </Touch>
          <Touch onPress={() => seekBy(SKIP_SECONDS)} accessibilityLabel="10 saniye ileri">
            <View style={styles.sideButton}>
              <RotateCw size={24} color="#ffffff" />
              <Txt size={10.5} style={{ color: "rgba(255,255,255,0.8)" }}>
                {SKIP_SECONDS}
              </Txt>
            </View>
          </Touch>
        </View>
        ) : null}

        {/* Alt şerit */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + space.md }]}>
          {showIntroSkip ? (
            <Touch onPress={() => seekTo(intro.end)} style={{ alignSelf: "flex-start" }}>
              <View style={[styles.pill, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
                <SkipForward size={13} color="#0b0b0c" />
                <Txt size={12.5} weight="semibold" style={{ color: "#0b0b0c" }}>
                  Açılışı atla
                </Txt>
              </View>
            </Touch>
          ) : null}

          <View {...pan.panHandlers} style={styles.trackWrap}>
            <View style={styles.track}>
              <View style={[styles.trackFill, { width: `${progressPercent}%` }]} />
              <View style={[styles.knob, { left: `${Math.min(99, progressPercent)}%` }]} />
            </View>
          </View>

          <View style={styles.bottomRow}>
            <Txt size={11.5} style={{ color: "rgba(255,255,255,0.8)", fontFamily: font.medium }}>
              {fmtClock(position)} / {fmtClock(duration)}
            </Txt>
            <View style={{ flex: 1 }} />
            {episode > 1 ? (
              <Touch
                onPress={() => router.replace(`/izle/${animeId}/${episode - 1}`)}
                accessibilityLabel="Önceki bölüm"
              >
                <View style={styles.smallButton}>
                  <ChevronLeft size={18} color="#ffffff" />
                </View>
              </Touch>
            ) : null}
            <Touch onPress={() => setSheet("episodes")} accessibilityLabel="Bölümler">
              <View style={styles.smallButton}>
                <Layers size={16} color="#ffffff" />
              </View>
            </Touch>
            {episode < totalEpisodes ? (
              <Touch
                onPress={() => router.replace(`/izle/${animeId}/${episode + 1}`)}
                accessibilityLabel="Sonraki bölüm"
              >
                <View style={styles.smallButton}>
                  <ChevronRight size={18} color="#ffffff" />
                </View>
              </Touch>
            ) : null}
            <Touch onPress={() => setSheet("speed")} accessibilityLabel="Oynatma hızı">
              <View style={styles.smallButton}>
                <Txt size={11.5} weight="semibold" style={{ color: "#ffffff" }}>
                  {speed}x
                </Txt>
              </View>
            </Touch>
          </View>
        </View>
      </Animated.View>

      <AppSheet visible={sheet === "sources"} onClose={() => setSheet("none")} title="Kaynaklar">
        <View style={{ gap: space.sm, paddingBottom: space.lg }}>
          {sources.map((source, index) => (
            <Touch
              key={`${source.url}-${index}`}
              onPress={() => {
                setSourceIndex(index);
                setSheet("none");
                toast(`${source.quality ?? prettyServer(source.server) ?? "Kaynak"} seçildi`);
              }}
            >
              <View
                style={[
                  styles.sheetRow,
                  {
                    borderColor: index === sourceIndex ? palette.primary : palette.border,
                    backgroundColor: index === sourceIndex ? palette.accent : palette.card,
                  },
                ]}
              >
                <Txt size={13.5} weight="medium">
                  {source.quality ?? prettyServer(source.server) ?? `Kaynak ${index + 1}`}
                </Txt>
                <Txt size={11.5} tone="muted">
                  {[source.server, source.type?.toUpperCase()].filter(Boolean).join(" · ")}
                </Txt>
              </View>
            </Touch>
          ))}
          {sources.length === 0 ? (
            <Txt size={13} tone="muted">
              Kaynak yok.
            </Txt>
          ) : null}
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "speed"} onClose={() => setSheet("none")} title="Oynatma hızı">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingBottom: space.lg }}>
          {SPEEDS.map((value) => (
            <Touch
              key={value}
              onPress={() => {
                player.playbackRate = value;
                setSpeed(value);
                setSheet("none");
              }}
            >
              <View
                style={[
                  styles.sheetChip,
                  {
                    borderColor: speed === value ? palette.primary : palette.border,
                    backgroundColor: speed === value ? palette.accent : palette.card,
                  },
                ]}
              >
                <Txt size={13} weight="semibold">
                  {value}x
                </Txt>
              </View>
            </Touch>
          ))}
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "episodes"} onClose={() => setSheet("none")} title="Bölümler">
        <View style={styles.episodeGrid}>
          {Array.from({ length: totalEpisodes }).map((_, index) => {
            const number = index + 1;
            const active = number === episode;
            return (
              <Touch
                key={number}
                onPress={() => {
                  setSheet("none");
                  router.replace(`/izle/${animeId}/${number}`);
                }}
                style={{ width: 56 }}
              >
                <View
                  style={[
                    styles.episodeTile,
                    {
                      borderColor: active ? palette.primary : palette.border,
                      backgroundColor: active ? palette.accent : palette.card,
                    },
                  ]}
                >
                  <Txt size={13} weight={active ? "semibold" : "medium"}>
                    {number}
                  </Txt>
                </View>
              </Touch>
            );
          })}
        </View>
      </AppSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  stateLayer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  stateCard: {
    maxWidth: Math.min(380, 340),
    alignItems: "center",
    gap: space.sm,
    padding: space.xl,
    borderRadius: radius.sheet,
    backgroundColor: "rgba(12,12,16,0.82)",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.lg,
    height: 38,
    borderRadius: radius.field,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  circleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  centerRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xxxl,
  },
  sideButton: { alignItems: "center", gap: 2, width: 64 },
  playButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomBar: {
    paddingHorizontal: space.lg,
    gap: space.sm,
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingTop: space.md,
  },
  trackWrap: { height: 28, justifyContent: "center" },
  track: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.28)" },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: "#ffffff" },
  knob: {
    position: "absolute",
    top: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#ffffff",
    marginLeft: -6,
  },
  bottomRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  smallButton: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  sheetRow: {
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    gap: 2,
  },
  sheetChip: {
    minWidth: 64,
    height: 44,
    borderWidth: 1,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  episodeGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingBottom: space.lg },
  episodeTile: {
    height: 44,
    borderWidth: 1,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
});
