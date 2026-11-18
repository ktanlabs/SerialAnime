import { useEventListener } from "expo";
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
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
} from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, getToken, mediaUrl } from "../../../src/api";
import { fmtClock } from "../../../src/format";
import { usePalette, useSession, useToast } from "../../../src/state";
import { font, radius, space } from "../../../src/theme";
import { subtitleAt, useSubtitleCues } from "../../../src/subtitles";
import { IS_TV } from "../../../src/tv";
import type { StreamResponse, StreamSource, TitleResponse } from "../../../src/types";
import { AppSheet, Txt, Touch } from "../../../src/ui";

/**
 * Oynatıcı — sitenin akış köprüsünün üzerinde, native (ExoPlayer / AVPlayer) oynatma.
 *
 * Akış: `/api/player/stream` → önbellekte kaynak varsa anında oynar; yoksa çözümleme başlar ve uç
 * nokta `202 pending` döner. Oynatıcı "Kaynak bulunuyor" gösterip birkaç saniyede bir sorar.
 * Açılmayan kaynak `/api/player/report` ile bildirilir, listeden düşer.
 *
 * Dayanıklılık notları (iOS çökmesi sonrası):
 *  - Kaynak değişimi tek kapıdan (`switching`) yürür: aynı anda iki `replace` çağrısı native
 *    oynatıcıyı bozuyordu.
 *  - `player.replaceAsync` düz adresle çağrılır; içerik türü parametresi native tarafta
 *    platforma göre farklı davrandığı için kullanılmaz (sunucu doğru `content-type` veriyor).
 *  - Her şey `try/catch` içinde; durum yoklaması hata fırlatmaz.
 *  - Jest/pan yerine ilerleme çubuğuna dokunarak sarma: tam ekran jest katmanı iOS'ta
 *    oynatıcı yüzeyiyle çakışabiliyordu.
 *  - `currentTime` yalnızca oynatıcı `readyToPlay` iken yazılır: hazırlık sırasında sarma iOS'ta
 *    AVPlayer'ı çökertiyordu. Kaldığı yer bu yüzden bir ref'te bekletilir.
 *  - Android'de `VideoView` `textureView` yüzeyiyle çizer: SurfaceView katmanı özel kontrol
 *    katmanlarının altında kalıp videoyu görünmez bırakıyordu.
 */

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SKIP_SECONDS = 10;
const MAX_SOURCE_ATTEMPTS = 4;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Hoster'ın teknik sunucu adlarını (`M3U8Playlist`) kullanıcıya "HLS" olarak gösterir. */
function prettyServer(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^(m3u8 ?playlist|m3u8|hls|file|mp4|progressive|dash)$/i.test(trimmed)) return "HLS";
  return trimmed;
}

/** Proxy adresindeki `t` belirteci (açılmayan kaynağı bildirmek için). */
function tokenFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /[?&]t=([^&]+)/.exec(url);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export default function PlayerScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { status: sessionStatus } = useSession();
  const { toast } = useToast();

  const params = useLocalSearchParams<{ animeId: string; episode: string }>();
  const animeId = Number(params.animeId);
  const episode = Number(params.episode);

  const [meta, setMeta] = useState<TitleResponse["anime"] | null>(null);
  const [sources, setSources] = useState<StreamSource[]>([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [subtitleTracks, setSubtitleTracks] = useState<{ label: string; url: string }[]>([]);
  /** -1: altyazı kapalı; aksi hâlde `subtitleTracks` indeksi. */
  const [subtitleIndex, setSubtitleIndex] = useState(-1);
  const [phase, setPhase] = useState<"loading" | "pending" | "ready" | "empty" | "error">("loading");
  const [message, setMessage] = useState<string>("Kaynak bulunuyor");
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [sheet, setSheet] = useState<"none" | "sources" | "episodes" | "speed">("none");
  const [intro, setIntro] = useState<{ start: number; end: number } | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportedRef = useRef<Set<string>>(new Set());
  const switchingRef = useRef(false);
  const attemptsRef = useRef(0);
  const resumeRef = useRef<number | null>(null);
  /**
   * Kaldığı yerden devam: konum, oynatıcı `readyToPlay` olana KADAR bekletilir.
   * iOS'ta AVPlayer hazır olmadan `currentTime` yazmak native tarafta çökmeye yol açıyordu.
   */
  const pendingSeekRef = useRef<number | null>(null);
  const endedRef = useRef(false);
  const introSkippedRef = useRef(false);
  /** Sunucudaki oynatıcı tercihleri (ayarlar ekranında değiştirilir). */
  const prefsRef = useRef({ autoSkipIntro: false, autoplayNextEpisode: true });

  const player = useVideoPlayer(null, (instance) => {
    instance.timeUpdateEventInterval = 0.5;
    instance.loop = false;
  });

  const opacity = useRef(new Animated.Value(1)).current;

  /* ---------------------------------------------------------------- yönlendirme */

  useEffect(() => {
    if (IS_TV || phase !== "ready") return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );
    return () => {
      // Sabit portrait'a kilitlemek yerine serbest bırak: uygulamanın geri kalanı
      // cihazın kendi yön tercihine döner.
      void ScreenOrientation.unlockAsync().catch(() => undefined);
    };
  }, [phase]);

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
        resumeRef.current = data.resume.positionSec;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [animeId, episode]);

  /* Oynatıcı tercihleri: açılışı atla / sonraki bölüme geç. */
  useEffect(() => {
    if (sessionStatus !== "auth") return;
    api<{ player?: { autoSkipIntro?: boolean; autoplayNextEpisode?: boolean } }>(
      "/api/app/settings",
    )
      .then((data) => {
        prefsRef.current = {
          autoSkipIntro: data.player?.autoSkipIntro ?? false,
          autoplayNextEpisode: data.player?.autoplayNextEpisode ?? true,
        };
      })
      .catch(() => undefined);
  }, [sessionStatus]);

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
    setMessage("Kaynak bulunuyor");
    for (let attempt = 0; attempt < 45; attempt += 1) {
      try {
        const data = await api<StreamResponse>(`/api/player/stream?animeId=${animeId}&episode=${episode}`);
        if (data.status === "pending") {
          setPhase("pending");
          await sleep((data.retryAfter ?? 4) * 1000);
          continue;
        }
        const list = (data.sources ?? []).filter(Boolean);
        if (list.length > 0) {
          attemptsRef.current = 0;
          endedRef.current = false;
          setSources(list);
          setSourceIndex(0);
          // Sağlayıcı altyazı verdiyse Türkçe olanı varsayılan seç; yoksa ilk iz.
          const tracks = (data.subtitles ?? []).filter(
            (track): track is { label: string; url: string } => Boolean(track?.url),
          );
          setSubtitleTracks(tracks);
          const turkish = tracks.findIndex((track) => /t(ü|u)rk|turkish|\btr\b/i.test(track.label));
          setSubtitleIndex(tracks.length > 0 ? (turkish >= 0 ? turkish : 0) : -1);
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
  const activeUrl = activeSource ? mediaUrl(activeSource.url) : null;
  const activeSubtitle = subtitleIndex >= 0 ? subtitleTracks[subtitleIndex] ?? null : null;
  const subtitleCues = useSubtitleCues(activeSubtitle ? mediaUrl(activeSubtitle.url) : null);
  const subtitleText = phase === "ready" ? subtitleAt(subtitleCues, position) : null;

  /** Açılmayan kaynağı bildirir ve sıradakine geçer (en fazla `MAX_SOURCE_ATTEMPTS`). */
  const failCurrent = useCallback(async () => {
    attemptsRef.current += 1;
    if (attemptsRef.current > MAX_SOURCE_ATTEMPTS) {
      setPhase("empty");
      setMessage("Kaynaklar açılamadı. Yeniden dene.");
      return;
    }
    const token = tokenFromUrl(activeUrl);
    if (token && !reportedRef.current.has(token)) {
      reportedRef.current.add(token);
      await api("/api/player/report", {
        method: "POST",
        body: { animeId, episode, token },
      }).catch(() => undefined);
    }
    if (sourceIndex + 1 < sources.length) {
      setSourceIndex((current) => current + 1);
    } else {
      setPhase("empty");
      setMessage("Kaynaklar açılamadı. Yeniden dene.");
    }
  }, [activeUrl, animeId, episode, sourceIndex, sources.length]);

  useEffect(() => {
    if (!activeUrl) return;
    let cancelled = false;

    (async () => {
      if (switchingRef.current) return;
      switchingRef.current = true;
      try {
        await player.replaceAsync(activeUrl);
        if (cancelled) return;
        const resumeAt = resumeRef.current;
        resumeRef.current = null;
        if (resumeAt) {
          // Hazır değilse bekle: konum `statusChange → readyToPlay` anında yazılır.
          if (player.status === "readyToPlay") {
            try {
              player.currentTime = resumeAt;
            } catch {
              // yok sayılır
            }
          } else {
            pendingSeekRef.current = resumeAt;
          }
        }
        player.play();
      } catch {
        if (!cancelled) void failCurrent();
      } finally {
        switchingRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [player, activeUrl, failCurrent]);

  /* Oynatıcı hata olayı: durum yoklamasına ek olarak olaydan da beslenir. */
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error" && !switchingRef.current) void failCurrent();
    if (status === "readyToPlay") {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      if (target !== null) {
        try {
          player.currentTime = target;
        } catch {
          // Konum yazılamazsa bölüm baştan oynar; çökmekten iyidir.
        }
      }
    }
  });

  // Durum/konum yoklaması: expo-video alanları sürümler arası değişebiliyor, okuma try/catch'te.
  useEffect(() => {
    const timer = setInterval(() => {
      try {
        const current = player.currentTime ?? 0;
        const total = player.duration ?? 0;
        setPosition(current);
        setDuration(total);
        setPlaying(Boolean(player.playing));

        // Açılışı otomatik atla: ayar açıksa ve konum intro aralığındaysa bir kez sarma yapılır.
        if (
          intro &&
          prefsRef.current.autoSkipIntro &&
          !introSkippedRef.current &&
          current > intro.start &&
          current < intro.end - 2 &&
          total > 0
        ) {
          introSkippedRef.current = true;
          // Yalnızca hazır oynatıcıda sarılır (iOS'ta hazırlık sırasında sarma çökertiyordu).
          if (player.status === "readyToPlay") {
            try {
              player.currentTime = intro.end;
            } catch {
              // yok sayılır
            }
          }
        }

        if (total > 0 && current >= total - 0.6 && !player.playing && !endedRef.current) {
          endedRef.current = true;
          const totalEpisodes = meta?.episodes ?? 0;
          if (prefsRef.current.autoplayNextEpisode && episode < totalEpisodes) {
            router.replace(`/izle/${animeId}/${episode + 1}`);
          }
        }
      } catch {
        // Oynatıcı henüz hazır değil: sonraki turda okunur.
      }
    }, 700);
    return () => clearInterval(timer);
  }, [player, meta?.episodes, episode, animeId, router]);

  /** Uygulama arka plana giderken oynatmayı duraklat (iOS'ta ses oturumu kapanırken çökme olmaz). */
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        try {
          player.pause();
        } catch {
          // yok sayılır
        }
      }
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(
    () => () => {
      try {
        player.pause();
      } catch {
        // yok sayılır
      }
    },
    [player],
  );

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
    return () => {
      clearInterval(timer);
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
    try {
      if (player.playing) player.pause();
      else player.play();
    } catch {
      // yok sayılır
    }
    showControls();
  };

  const seekBy = (seconds: number) => {
    try {
      player.seekBy(seconds);
    } catch {
      // yok sayılır
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    showControls();
  };

  const seekTo = (seconds: number) => {
    try {
      player.currentTime = Math.max(0, Math.min(seconds, duration || seconds));
    } catch {
      // yok sayılır
    }
    showControls();
  };

  const progressPercent = duration > 0 ? (position / duration) * 100 : 0;
  const totalEpisodes = meta?.episodes ?? 0;
  const showIntroSkip = intro && position > intro.start && position < intro.end - 3;
  const sourcesLabel = activeSource
    ? [activeSource.quality, prettyServer(activeSource.server)].filter(Boolean).join(" · ") || "Kaynak"
    : "Kaynak";

  return (
    <View style={styles.root}>
      {/*
        Android'de SurfaceView ayrı bir pencere katmanında çizilir; oynatıcının üstündeki özel
        kontrol katmanları (dokunma alanı, durum kartı) yüzeyi kapatınca video görünmüyordu.
        TextureView aynı katmanda çizildiği için üstteki katmanlar videoyu gizlemez. iOS yok sayar.
      */}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
        allowsPictureInPicture={false}
        surfaceType="textureView"
      />

      {/* Dokunma alanı: tek dokunuş kontrolleri açar/kapatır. */}
      <View
        style={StyleSheet.absoluteFill}
        onTouchEnd={(event) => {
          const x = event.nativeEvent.locationX ?? 0;
          if (controlsVisible) {
            setControlsVisible(false);
            Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start();
          } else if (x >= 0) {
            showControls();
          }
        }}
      />

      {/* Altyazı: native oynatıcı ayrı .vtt dosyalarını kendiliğinden çizmediği için metin katmanı. */}
      {subtitleText ? (
        <View pointerEvents="none" style={[styles.subtitleLayer, { paddingBottom: insets.bottom + 96 }]}>
          <Text style={styles.subtitleText}>{subtitleText}</Text>
        </View>
      ) : null}

      {phase !== "ready" ? (
        <View style={styles.stateLayer} pointerEvents="box-none">
          <View style={styles.stateCard}>
            {phase === "loading" || phase === "pending" ? <PlayerLoadingBar /> : null}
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
          <Touch
            onPress={() => router.push(`/anime/${animeId}`)}
            accessibilityLabel="Detay ve yorumlar"
          >
            <View style={styles.circleButton}>
              <MessageSquare size={16} color="#ffffff" />
            </View>
          </Touch>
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

        {/* Orta: geri / oynat-durdur / ileri. */}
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
        ) : (
          <View style={{ flex: 1 }} />
        )}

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

          {/* İlerleme: dokunulan noktaya sarar (tam ekran jest katmanı yerine güvenli yol). */}
          <View
            style={styles.trackWrap}
            onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
            onTouchEnd={(event) => {
              if (duration <= 0 || trackWidth <= 0) return;
              const ratio = Math.max(0, Math.min(1, (event.nativeEvent.locationX ?? 0) / trackWidth));
              seekTo(ratio * duration);
            }}
          >
            <View style={styles.track}>
              <View style={[styles.trackFill, { width: `${progressPercent}%` }]} />
              <View style={[styles.knob, { left: `${Math.min(99, progressPercent)}%` }]} />
            </View>
          </View>

          <View style={styles.bottomRow}>
            <Txt size={11.5} style={{ color: "rgba(255,255,255,0.8)", fontFamily: font.medium }}>
              {fmtClock(position)} / {fmtClock(duration)}
            </Txt>
            <View style={{ flex: 1, minWidth: 4 }} />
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
                attemptsRef.current = 0;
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

          {subtitleTracks.length > 0 ? (
            <View style={{ gap: space.sm, paddingTop: space.md }}>
              <Txt size={11} weight="semibold" tone="muted" style={{ letterSpacing: 0.4 }}>
                ALTYAZI
              </Txt>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                <Touch onPress={() => setSubtitleIndex(-1)}>
                  <View
                    style={[
                      styles.sheetChip,
                      {
                        borderColor: subtitleIndex === -1 ? palette.primary : palette.border,
                        backgroundColor: subtitleIndex === -1 ? palette.accent : palette.card,
                      },
                    ]}
                  >
                    <Txt size={12.5} weight="semibold">
                      Kapalı
                    </Txt>
                  </View>
                </Touch>
                {subtitleTracks.map((track, index) => (
                  <Touch key={`${track.label}-${index}`} onPress={() => setSubtitleIndex(index)}>
                    <View
                      style={[
                        styles.sheetChip,
                        {
                          borderColor: subtitleIndex === index ? palette.primary : palette.border,
                          backgroundColor: subtitleIndex === index ? palette.accent : palette.card,
                        },
                      ]}
                    >
                      <Txt size={12.5} weight="semibold">
                        {track.label || `Altyazı ${index + 1}`}
                      </Txt>
                    </View>
                  </Touch>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "speed"} onClose={() => setSheet("none")} title="Oynatma hızı">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingBottom: space.lg }}>
          {SPEEDS.map((value) => (
            <Touch
              key={value}
              onPress={() => {
                try {
                  player.playbackRate = value;
                } catch {
                  // yok sayılır
                }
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
  stateLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  stateCard: {
    maxWidth: 380,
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
    gap: space.sm,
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
  subtitleLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: space.lg,
  },
  subtitleText: {
    maxWidth: 900,
    textAlign: "center",
    color: "#ffffff",
    backgroundColor: "rgba(0,0,0,0.55)",
    overflow: "hidden",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: font.semibold,
    textShadowColor: "rgba(0,0,0,0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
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

/**
 * Kaynak aranırken gösterilen ince tarama çubuğu. Dönen simge yerine tek satır metinle
 * birlikte sakin bir ilerleme hissi verir; süre bilinmediği için belirsiz (indeterminate).
 */
function PlayerLoadingBar() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(progress, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [progress]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Kaynak bulunuyor"
      style={{
        width: 132,
        height: 3,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.16)",
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          width: 44,
          height: 3,
          borderRadius: 999,
          backgroundColor: "#ffffff",
          transform: [
            {
              translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-44, 132] }),
            },
          ],
        }}
      />
    </View>
  );
}
