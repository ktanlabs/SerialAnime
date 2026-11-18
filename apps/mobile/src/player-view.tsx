import { LinearGradient } from "expo-linear-gradient";
import { VideoView, useVideoPlayer, type VideoSource } from "expo-video";
import * as Haptics from "expo-haptics";
import * as ScreenOrientation from "expo-screen-orientation";
import {
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  ListVideo,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  TriangleAlert,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, getToken, mediaUrl } from "./api";
import { fmtClock } from "./format";
import { usePalette, useSession } from "./state";
import { subtitleAt, useSubtitleCues } from "./subtitles";
import { font, radius, space } from "./theme";
import type { StreamResponse, StreamSource, TitleResponse } from "./types";

/**
 * Oynatıcı — sıfırdan yazılmış native yüzey.
 *
 * Neden yeniden yazıldı (önceki sürümün iki somut hatası):
 *
 *  1. **Android'de video görünmüyordu.** Akış köprüsü (`/api/player/stream`) imzalı bir proxy
 *     adresi verir: `/api/player/media?t=…`. Adresin uzantısı yoktur, bu yüzden ExoPlayer içerik
 *     türünü tahmin edemiyor ve boş bir oynatıcı açıyordu. Artık kaynağın türü sunucudan gelen
 *     `type` alanından okunup `VideoSource.contentType` olarak AÇIKÇA verilir (`hls` / `dash` /
 *     `progressive`); oynatıcı videoyu ilk karede çizer.
 *  2. **iOS'ta herhangi bir tuşa basınca uygulama çöküyordu.** Eski yüzey, video katmanının
 *     üstünde Animated + Modal + haptik ve hazır olmayan oynatıcıya yazma denemeleri iç içeydi.
 *     Yeni yüzeyde: modal yok (paneller aynı ağaçta mutlak konumlu), video üstünde animasyon yok,
 *     iOS'ta haptik yok, `currentTime` yalnızca `readyToPlay` durumunda ve try/catch içinde
 *     yazılır. Tüm native çağrılar tek bir `safely()` kapısından geçer.
 *
 * Akış: kaynak önbellekte varsa anında oynar; yoksa köprü çözümleme başlatır ve `202 pending`
 * döner — oynatıcı "Kaynak hazırlanıyor" gösterip birkaç saniyede bir sorar. Açılmayan kaynak
 * `/api/player/report` ile bildirilir ve sıradaki kaynağa geçilir.
 */

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SKIP_SECONDS = 10;
const MAX_SOURCE_ATTEMPTS = 4;
const CONTROLS_TIMEOUT_MS = 4_500;
/** Kaynak yoklaması: köprü `retryAfter` vermezse bu aralıkla sorulur. */
const POLL_FALLBACK_SEC = 4;
const MAX_POLLS = 45;
/** Bölüm sonu kartı geri sayımı. */
const NEXT_EPISODE_DELAY_SEC = 8;

type Phase = "loading" | "pending" | "ready" | "empty" | "error";
type Panel = "none" | "sources" | "speed" | "subtitles" | "episodes";

/** Native oynatıcı çağrılarının tek kapısı: hiçbir hata yüzeye çıkmaz, çökme olmaz. */
function safely(fn: () => void): void {
  try {
    fn();
  } catch {
    // Oynatıcı henüz hazır değilse ya da bu sürümde alan yoksa sessizce geçilir.
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Dokunsal geri bildirim yalnızca Android'de: iOS'ta oynatma yüzeyi üzerinde gereksiz risk. */
function tap() {
  if (Platform.OS !== "android") return;
  void Haptics.selectionAsync().catch(() => undefined);
}

/** Hoster'ın teknik sunucu adlarını kullanıcıya anlaşılır biçimde gösterir. */
function prettyServer(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^(m3u8 ?playlist|m3u8|hls|file|mp4|progressive|dash)$/i.test(trimmed)) return "HLS";
  return trimmed;
}

/** Kaynağın gerçek türü — proxy adresinde uzantı olmadığı için AÇIKÇA belirtilmelidir. */
function sourceContentType(source: StreamSource | null): "hls" | "dash" | "progressive" {
  if (!source) return "progressive";
  const raw = `${source.type ?? ""} ${source.url ?? ""}`.toLowerCase();
  if (raw.includes("mpd") || raw.includes("dash")) return "dash";
  if (raw.includes("m3u8") || raw.includes("hls") || raw.includes("mpegurl")) return "hls";
  return "progressive";
}

/** Proxy adresindeki `t` belirteci (açılmayan kaynağı bildirmek için). */
function tokenFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /[?&]t=([^&]+)/.exec(url);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export interface PlayerViewProps {
  animeId: number;
  episode: number;
  /** Kapat: geri tuşu, üst şeritteki kapat düğmesi ve bölüm sonu. */
  onClose: () => void;
  /** Bölüm değiştir: bölüm listesi, önceki/sonraki ve otomatik geçiş. */
  onChangeEpisode?: (episode: number) => void;
  /** Yorumlar/detay: üst şeritteki bilgi düğmesi. */
  onOpenDetail?: () => void;
  /** TV'de kumanda odağı ve daha büyük hedefler. */
  tv?: boolean;
}

export function PlayerView({
  animeId,
  episode,
  onClose,
  onChangeEpisode,
  onOpenDetail,
  tv = false,
}: PlayerViewProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { status: sessionStatus } = useSession();

  const [meta, setMeta] = useState<TitleResponse["anime"] | null>(null);
  const [sources, setSources] = useState<StreamSource[]>([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [subtitleTracks, setSubtitleTracks] = useState<{ label: string; url: string }[]>([]);
  const [subtitleIndex, setSubtitleIndex] = useState(-1);

  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("Kaynak hazırlanıyor");

  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [ready, setReady] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [panel, setPanel] = useState<Panel>("none");
  const [speed, setSpeed] = useState(1);
  const [intro, setIntro] = useState<{ start: number; end: number } | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportedRef = useRef<Set<string>>(new Set());
  const attemptsRef = useRef(0);
  const attachSeq = useRef(0);
  const resumeRef = useRef<number | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const startedRef = useRef(false);
  const finishedRef = useRef(false);
  const introSkippedRef = useRef(false);
  const readyRef = useRef(false);
  const failedUrlRef = useRef<string | null>(null);
  const positionRef = useRef(0);
  const durationRef = useRef(0);
  const prefsRef = useRef({ autoSkipIntro: false, autoplayNextEpisode: true });
  const closedRef = useRef(false);

  const player = useVideoPlayer(null, (instance) => {
    instance.timeUpdateEventInterval = 0.5;
    instance.loop = false;
    instance.staysActiveInBackground = false;
  });

  const totalEpisodes = meta?.episodes ?? 0;
  const activeSource = sources[sourceIndex] ?? null;
  const activeUrl = activeSource ? mediaUrl(activeSource.url) : null;
  const activeSubtitle = subtitleIndex >= 0 ? subtitleTracks[subtitleIndex] ?? null : null;
  const subtitleCues = useSubtitleCues(
    phase === "ready" ? mediaUrl(activeSubtitle?.url ?? null) : null,
  );
  const subtitleText = phase === "ready" ? subtitleAt(subtitleCues, position) : null;
  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, (scrub ?? position) / duration)) : 0;
  const fillWidth = Math.round(trackWidth * progressRatio);
  const showIntroSkip = Boolean(intro && position > intro.start && position < intro.end - 3);
  const landscape = width >= height;
  const sourcesLabel = activeSource
    ? [activeSource.quality, prettyServer(activeSource.server)].filter(Boolean).join(" · ") ||
      "Kaynak"
    : "Kaynak";
  const subtitleLabel =
    subtitleIndex >= 0
      ? subtitleTracks[subtitleIndex]?.label || `Altyazı ${subtitleIndex + 1}`
      : "Kapalı";

  /* ------------------------------------------------------------------ kapatma */

  const goToEpisode = useCallback(
    (next: number) => {
      if (!onChangeEpisode || next < 1) {
        onClose();
        return;
      }
      safely(() => player.pause());
      onChangeEpisode(next);
    },
    [onChangeEpisode, onClose, player],
  );

  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    safely(() => player.pause());
    // Son konum yazılır: ekran kapanırken ilerleme kaybolmaz.
    if (
      sessionStatus === "auth" &&
      getToken() &&
      durationRef.current > 5 &&
      positionRef.current > 5
    ) {
      void api("/api/progress", {
        method: "PUT",
        body: {
          animeId,
          episode,
          positionSec: Math.floor(positionRef.current),
          durationSec: Math.floor(durationRef.current),
        },
      }).catch(() => undefined);
    }
    onClose();
  }, [animeId, episode, onClose, player, sessionStatus]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (panel !== "none") {
        setPanel("none");
        return true;
      }
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close, panel]);

  /* ------------------------------------------------------------------ veri */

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
        /*
         * Başlık bilgisi kaynak yüklendikten SONRA gelebilir. Oynatıcı hazırsa ve henüz baştan
         * birkaç saniyeden fazla oynatılmadıysa kaldığı yer doğrudan uygulanır; değilse
         * `pendingSeekRef` üzerinden yükleme tamamlanınca uygulanır.
         */
        if (readyRef.current && positionRef.current < 5) {
          try {
            player.currentTime = data.resume.positionSec;
            positionRef.current = data.resume.positionSec;
            setPosition(data.resume.positionSec);
          } catch {
            resumeRef.current = data.resume.positionSec;
          }
        } else {
          resumeRef.current = data.resume.positionSec;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [animeId, episode, player]);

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

  const loadStream = useCallback(async () => {
    attemptsRef.current = 0;
    failedUrlRef.current = null;
    introSkippedRef.current = false;
    finishedRef.current = false;
    setFinished(false);
    setNextCountdown(null);
    setPosition(0);
    positionRef.current = 0;
    setDuration(0);
    durationRef.current = 0;
    setPhase("loading");
    setMessage("Kaynak hazırlanıyor");
    // Bölüm değişiminde eski bölümün sesi arkada sürmez.
    safely(() => player.pause());

    for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
      if (closedRef.current) return;
      try {
        const data = await api<StreamResponse>(
          `/api/player/stream?animeId=${animeId}&episode=${episode}`,
        );
        if (data.status === "pending") {
          setPhase("pending");
          setMessage("Kaynak hazırlanıyor");
          await sleep((data.retryAfter ?? POLL_FALLBACK_SEC) * 1000);
          continue;
        }

        const list = (data.sources ?? []).filter(Boolean);
        if (list.length === 0) {
          setPhase("empty");
          setMessage("Bu bölüm için kaynak bulunamadı");
          return;
        }

        const tracks = (data.subtitles ?? []).filter(
          (track): track is { label: string; url: string } => Boolean(track?.url),
        );
        setSources(list);
        setSourceIndex(0);
        setSubtitleTracks(tracks);
        const turkish = tracks.findIndex((track) => /t(ü|u)rk|turkish|\btr\b/i.test(track.label));
        setSubtitleIndex(tracks.length > 0 ? (turkish >= 0 ? turkish : 0) : -1);
        setFinished(false);
        finishedRef.current = false;
        setPhase("ready");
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
          await sleep(POLL_FALLBACK_SEC * 1000);
          continue;
        }
        setPhase("error");
        setMessage(
          status === 503
            ? "Sunucuda oynatıcı yapılandırılmamış"
            : status === 502
              ? "Kaynak çözücü şu an yanıt vermiyor"
              : "Kaynağa ulaşılamadı. Bağlantını kontrol et.",
        );
        return;
      }
    }

    setPhase("error");
    setMessage("Kaynak hazırlanamadı. Tekrar dene.");
  }, [animeId, episode, player]);

  useEffect(() => {
    void loadStream();
  }, [loadStream]);

  /*
   * `closedRef` yalnızca ekran gerçekten kapanırken işaretlenir. Bunu `loadStream` efektinin
   * temizliğine bağlamak, bölüm değiştiğinde de "kapandı" damgası vuruyordu: ilerleme
   * kaydı ve durum yoklaması sessizce duruyordu.
   */
  useEffect(
    () => () => {
      closedRef.current = true;
    },
    [],
  );

  /* --------------------------------------------------------------- oynatma */

  /** Açılmayan kaynağı bildirir ve sıradakine geçer. */
  const failCurrent = useCallback(() => {
    attemptsRef.current += 1;
    if (attemptsRef.current > MAX_SOURCE_ATTEMPTS) {
      setPhase("empty");
      setMessage("Kaynaklar açılamadı. Yeniden dene.");
      return;
    }
    const token = tokenFromUrl(activeUrl);
    if (token && !reportedRef.current.has(token)) {
      reportedRef.current.add(token);
      void api("/api/player/report", { method: "POST", body: { animeId, episode, token } }).catch(
        () => undefined,
      );
    }
    if (sourceIndex + 1 < sources.length) {
      setSourceIndex((current) => current + 1);
    } else {
      setPhase("empty");
      setMessage("Kaynaklar açılamadı. Yeniden dene.");
    }
  }, [activeUrl, animeId, episode, sourceIndex, sources.length]);

  /** Kaynağı yükler: tür AÇIKÇA verilir, hazır olunca kaldığı yerden devam edilir. */
  const attach = useCallback(
    async (url: string, source: StreamSource | null) => {
      const seq = (attachSeq.current += 1);
      setReady(false);
      setBuffering(true);

      // Önce durdur: aynı anda iki yükleme native oynatıcıyı bozar.
      safely(() => player.pause());

      const videoSource: VideoSource = {
        uri: url,
        contentType: sourceContentType(source),
        metadata: {
          title: meta?.title ?? "Bölüm",
          artist: `${episode}. bölüm`,
        },
      };

      try {
        await player.replaceAsync(videoSource);
      } catch {
        // Eski sürümlerde `replaceAsync` yok: senkron yükleme.
        safely(() => player.replace(videoSource));
      }
      if (seq !== attachSeq.current || closedRef.current) return;

      const resumeAt = resumeRef.current;
      resumeRef.current = null;
      if (resumeAt && resumeAt > 5) {
        pendingSeekRef.current = resumeAt;
        setPosition(resumeAt);
      }

      startedRef.current = false;
      safely(() => player.play());
    },
    [episode, meta?.title, player],
  );

  useEffect(() => {
    if (!activeUrl) return;
    void attach(activeUrl, activeSource);
    // activeSource nesnesi her render'da yeniden kurulabildiği için yalnızca adres değişimine bağlıyız.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUrl]);

  /* Oynatıcı durum yoklaması: alanlar sürümler arası değişebilir, okuma try/catch'te. */
  useEffect(() => {
    const timer = setInterval(() => {
      if (closedRef.current) return;

      let status: string | null = null;
      safely(() => {
        status = String(player.status);
        const current = Number(player.currentTime ?? 0);
        const total = Number(player.duration ?? 0);
        if (Number.isFinite(current)) {
          positionRef.current = current;
          setPosition(current);
        }
        if (Number.isFinite(total) && total > 0) {
          durationRef.current = total;
          setDuration(total);
        }
        setPlaying(Boolean(player.playing));
      });

      const isReady = status === "readyToPlay";
      readyRef.current = isReady;
      setReady(isReady);
      setBuffering(status === "loading" || status === "idle");
      /*
       * Hata, kaynak başına BİR kez ele alınır: sıradaki kaynağa geçildiğinde yeni adres
       * denenir, aynı adres için döngüye girilmez.
       */
      if (status === "error" && activeUrl && failedUrlRef.current !== activeUrl) {
        failedUrlRef.current = activeUrl;
        failCurrent();
      }

      /* Hazır olunca bekleyen sarma uygulanır (iOS'ta hazırlık sırasında sarma çökertiyordu). */
      if (isReady && pendingSeekRef.current !== null) {
        const target = pendingSeekRef.current;
        pendingSeekRef.current = null;
        safely(() => {
          player.currentTime = target;
        });
        setPosition(target);
      }

      /* Açılışı otomatik atla (ayar açıksa, bir kez). */
      if (
        isReady &&
        intro &&
        prefsRef.current.autoSkipIntro &&
        !introSkippedRef.current &&
        positionRef.current > intro.start &&
        positionRef.current < intro.end - 2
      ) {
        introSkippedRef.current = true;
        safely(() => {
          player.currentTime = intro.end;
        });
      }

      /* Bölüm sonu: sonraki bölüm kartı / otomatik geçiş. */
      const total = durationRef.current;
      const current = positionRef.current;
      if (total > 0 && current >= total - 0.8 && !finishedRef.current) {
        finishedRef.current = true;
        setFinished(true);
        setControlsVisible(true);
        if (prefsRef.current.autoplayNextEpisode && episode < (meta?.episodes ?? 0)) {
          setNextCountdown(NEXT_EPISODE_DELAY_SEC);
        }
      }
    }, 500);

    return () => clearInterval(timer);
  }, [activeUrl, episode, failCurrent, intro, meta?.episodes, player]);

  /* Bölüm sonu geri sayımı: süre dolunca sonraki bölüm açılır. */
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) {
      goToEpisode(episode + 1);
      return;
    }
    const timer = setTimeout(
      () => setNextCountdown((current) => (current === null ? null : current - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [episode, goToEpisode, nextCountdown]);

  /* İlerleme kaydı: 10 saniyede bir ve kapanışta. */
  const saveProgress = useCallback(() => {
    if (sessionStatus !== "auth" || !getToken()) return;
    if (durationRef.current < 5 || positionRef.current < 5) return;
    void api("/api/progress", {
      method: "PUT",
      body: {
        animeId,
        episode,
        positionSec: Math.floor(positionRef.current),
        durationSec: Math.floor(durationRef.current),
      },
    }).catch(() => undefined);
  }, [animeId, episode, sessionStatus]);

  useEffect(() => {
    if (phase !== "ready") return;
    const timer = setInterval(saveProgress, 10_000);
    return () => clearInterval(timer);
  }, [phase, saveProgress]);

  /* Arka plana giderken duraklat: ses oturumu kapanırken oynatma sürmez. */
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") safely(() => player.pause());
    });
    return () => subscription.remove();
  }, [player]);

  /* Yatay kilidi yalnızca Android telefonda: iOS'ta yön tercihi sistemde kalır. */
  useEffect(() => {
    if (tv || Platform.OS !== "android") return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );
    return () => {
      void ScreenOrientation.unlockAsync().catch(() => undefined);
    };
  }, [tv]);

  useEffect(
    () => () => {
      safely(() => player.pause());
    },
    [player],
  );

  /* --------------------------------------------------------------- kontroller */

  const armHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      setControlsVisible(false);
      setPanel("none");
    }, CONTROLS_TIMEOUT_MS);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    armHide();
  }, [armHide]);

  useEffect(() => {
    if (controlsVisible && playing && panel === "none" && !finished) armHide();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [armHide, controlsVisible, playing, panel, finished]);

  const togglePlay = () => {
    if (playing) safely(() => player.pause());
    else {
      if (finishedRef.current) {
        finishedRef.current = false;
        setFinished(false);
        setNextCountdown(null);
        safely(() => {
          player.currentTime = 0;
        });
      }
      safely(() => player.play());
    }
    tap();
    revealControls();
  };

  const seekTo = (seconds: number) => {
    const total = durationRef.current;
    const target = Math.max(0, Math.min(seconds, total > 0 ? total - 0.5 : seconds));
    if (ready) {
      safely(() => {
        player.currentTime = target;
      });
    } else {
      pendingSeekRef.current = target;
    }
    setPosition(target);
    positionRef.current = target;
    if (finishedRef.current && target < (total > 0 ? total - 2 : target)) {
      finishedRef.current = false;
      setFinished(false);
      setNextCountdown(null);
    }
  };

  const seekBy = (seconds: number) => {
    seekTo(positionRef.current + seconds);
    tap();
    revealControls();
  };

  const applySpeed = (value: number) => {
    setSpeed(value);
    safely(() => {
      player.playbackRate = value;
    });
    setPanel("none");
  };

  /* Sürükleyerek sarma: tamamen JS tarafında, oynatıcıya yalnızca bırakınca yazılır. */
  const scrubRef = useRef<number | null>(null);
  const scrubBaseRef = useRef<number | null>(null);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const ratio = trackWidth > 0 ? event.nativeEvent.locationX / trackWidth : 0;
          const value = Math.max(0, Math.min(1, ratio)) * (durationRef.current || 0);
          scrubBaseRef.current = value;
          scrubRef.current = value;
          setScrub(value);
          revealControls();
        },
        onPanResponderMove: (_event, gesture) => {
          const delta = trackWidth > 0 ? (gesture.dx / trackWidth) * (durationRef.current || 0) : 0;
          const value = Math.max(
            0,
            Math.min(durationRef.current || 0, (scrubBaseRef.current ?? 0) + delta),
          );
          scrubRef.current = value;
          setScrub(value);
        },
        onPanResponderRelease: () => {
          const value = scrubRef.current;
          scrubRef.current = null;
          setScrub(null);
          if (value !== null) seekTo(value);
        },
        onPanResponderTerminate: () => {
          scrubRef.current = null;
          setScrub(null);
        },
      }),
    [revealControls, trackWidth],
  );

  /* ------------------------------------------------------------------ yüzey */

  return (
    <View style={styles.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
        allowsPictureInPicture={false}
        // Android'de TextureView: video ve kontrol katmanı aynı pencerede çizilir.
        {...(Platform.OS === "android" ? { surfaceType: "textureView" as const } : {})}
      />

      {/* Dokunma alanı: tek dokunuş kontrolleri açar/kapatır. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (panel !== "none") {
            setPanel("none");
            return;
          }
          if (controlsVisible) setControlsVisible(false);
          else revealControls();
        }}
      />

      {/* Altyazı katmanı. */}
      {subtitleText && !finished ? (
        <View
          pointerEvents="none"
          style={[styles.subtitleLayer, { paddingBottom: insets.bottom + 104 }]}
        >
          <Text style={styles.subtitleText}>{subtitleText}</Text>
        </View>
      ) : null}

      {/* Yükleniyor / kaynak yok. */}
      {phase !== "ready" ? (
        <View style={styles.stateLayer} pointerEvents="box-none">
          <View style={styles.stateCard}>
            {phase === "loading" || phase === "pending" ? (
              <LoadingSweep color={palette.primary} />
            ) : null}
            {phase === "empty" || phase === "error" ? (
              <TriangleAlert size={22} color="rgba(255,255,255,0.7)" />
            ) : null}
            <Text style={styles.stateTitle}>{message}</Text>
            {phase === "pending" ? (
              <Text style={styles.stateBody}>
                Bölüm ilk kez açılıyor: kaynaklar hazırlanıyor. Birkaç saniye sürebilir.
              </Text>
            ) : null}
            {phase === "empty" || phase === "error" ? (
              <View style={styles.stateRow}>
                <PillButton label="Yeniden dene" onPress={() => void loadStream()} solid />
                <PillButton label="Kapat" onPress={close} />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Üst şerit. */}
      {controlsVisible ? (
        <LinearGradient
          colors={["rgba(0,0,0,0.78)", "rgba(0,0,0,0.28)", "transparent"]}
          pointerEvents="box-none"
          style={[styles.topScrim, { paddingTop: insets.top + space.sm }]}
        >
          <View style={styles.topBar}>
            <IconButton label="Kapat" onPress={close} large={tv}>
              <X size={tv ? 26 : 19} color="#ffffff" />
            </IconButton>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[styles.title, tv && { fontSize: 22 }]}>
                {meta?.title ?? "Bölüm"}
              </Text>
              <Text numberOfLines={1} style={styles.subtitle}>
                {episode}. bölüm{totalEpisodes ? ` / ${totalEpisodes}` : ""} · {sourcesLabel}
                {buffering ? " · yükleniyor" : ""}
              </Text>
            </View>
            {onOpenDetail ? (
              <IconButton label="Detay" onPress={onOpenDetail} large={tv}>
                <ListVideo size={tv ? 24 : 18} color="#ffffff" />
              </IconButton>
            ) : null}
            <IconButton
              label="Altyazı"
              onPress={() => {
                setPanel(panel === "subtitles" ? "none" : "subtitles");
                revealControls();
              }}
              large={tv}
              active={subtitleIndex >= 0}
              accent={palette.primary}
            >
              <Captions size={tv ? 24 : 18} color="#ffffff" />
            </IconButton>
            <IconButton
              label="Kaynaklar"
              onPress={() => {
                setPanel(panel === "sources" ? "none" : "sources");
                revealControls();
              }}
              large={tv}
            >
              <Layers size={tv ? 24 : 18} color="#ffffff" />
            </IconButton>
            <IconButton
              label="Oynatma hızı"
              onPress={() => {
                setPanel(panel === "speed" ? "none" : "speed");
                revealControls();
              }}
              large={tv}
            >
              <Gauge size={tv ? 24 : 18} color="#ffffff" />
            </IconButton>
          </View>
        </LinearGradient>
      ) : null}

      {/* Orta kontroller. */}
      {controlsVisible && phase === "ready" && !finished ? (
        <View
          style={[styles.centerRow, { transform: [{ translateY: -space.lg }] }]}
          pointerEvents="box-none"
        >
          <RoundButton label="10 saniye geri" onPress={() => seekBy(-SKIP_SECONDS)} large={tv}>
            <RotateCcw size={tv ? 32 : 24} color="#ffffff" />
            <Text style={styles.roundHint}>{SKIP_SECONDS}</Text>
          </RoundButton>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? "Duraklat" : "Oynat"}
            hasTVPreferredFocus={tv}
            onPress={togglePlay}
            style={({ pressed }) => [
              styles.playButton,
              tv && styles.playButtonTV,
              { backgroundColor: pressed ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.96)" },
            ]}
          >
            {playing ? (
              <Pause size={tv ? 40 : 30} color="#0a0a0c" fill="#0a0a0c" />
            ) : (
              <Play size={tv ? 40 : 30} color="#0a0a0c" fill="#0a0a0c" style={{ marginLeft: 3 }} />
            )}
          </Pressable>
          <RoundButton label="10 saniye ileri" onPress={() => seekBy(SKIP_SECONDS)} large={tv}>
            <RotateCw size={tv ? 32 : 24} color="#ffffff" />
            <Text style={styles.roundHint}>{SKIP_SECONDS}</Text>
          </RoundButton>
        </View>
      ) : null}

      {/* Alt şerit. */}
      {controlsVisible ? (
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.9)"]}
          pointerEvents="box-none"
          style={[styles.bottomScrim, { paddingBottom: insets.bottom + space.md }]}
        >
          {nextCountdown !== null ? (
            <View style={styles.nextCard}>
              <Text style={styles.nextTitle}>Sonraki bölüm {nextCountdown} saniye içinde</Text>
              <View style={styles.stateRow}>
                <PillButton
                  label="Şimdi geç"
                  solid
                  onPress={() => {
                    setNextCountdown(null);
                    goToEpisode(episode + 1);
                  }}
                />
                <PillButton label="Vazgeç" onPress={() => setNextCountdown(null)} />
              </View>
            </View>
          ) : null}

          {showIntroSkip && intro && !finished ? (
            <Pressable
              onPress={() => {
                seekTo(intro.end);
                revealControls();
              }}
              style={({ pressed }) => [styles.introPill, pressed && { opacity: 0.8 }]}
            >
              <SkipForward size={14} color="#0a0a0c" />
              <Text style={styles.introText}>Açılışı atla</Text>
            </Pressable>
          ) : null}

          {/* İlerleme çubuğu: dokun ve sürükle. */}
          <View style={styles.progressRow}>
            <Text style={styles.timeText}>{fmtClock(scrub ?? position)}</Text>
            <View
              style={styles.trackHit}
              onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
              {...panResponder.panHandlers}
            >
              <View style={styles.track}>
                <View
                  style={[styles.trackFill, { width: fillWidth, backgroundColor: palette.primary }]}
                />
                <View
                  style={[styles.knob, { left: fillWidth, backgroundColor: palette.primary }]}
                />
              </View>
            </View>
            <Text style={styles.timeText}>{duration > 0 ? fmtClock(duration) : "--:--"}</Text>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                setPanel("episodes");
                revealControls();
              }}
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
            >
              <Layers size={16} color="#ffffff" />
              <Text style={styles.actionText}>Bölümler</Text>
            </Pressable>

            <Pressable
              onPress={() => applySpeed(speed === 1 ? 1.25 : 1)}
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
            >
              <Text style={styles.actionText}>{speed}x</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setPanel("subtitles");
                revealControls();
              }}
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
            >
              <Captions size={16} color="#ffffff" />
              <Text numberOfLines={1} style={styles.actionText}>
                {subtitleLabel}
              </Text>
            </Pressable>

            <View style={{ flex: 1 }} />

            {episode > 1 ? (
              <IconButton label="Önceki bölüm" onPress={() => goToEpisode(episode - 1)} small>
                <ChevronLeft size={18} color="#ffffff" />
              </IconButton>
            ) : null}
            {episode < totalEpisodes ? (
              <IconButton label="Sonraki bölüm" onPress={() => goToEpisode(episode + 1)} small>
                <ChevronRight size={18} color="#ffffff" />
              </IconButton>
            ) : null}
          </View>
        </LinearGradient>
      ) : null}

      {/* Bölüm sonu kartı. */}
      {finished && controlsVisible ? (
        <View style={styles.finishedCard}>
          <Check size={18} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.finishedTitle}>
              {episode < totalEpisodes ? `${episode}. bölüm tamamlandı` : "Bölümü bitirdin"}
            </Text>
            <Text style={styles.finishedBody}>
              {episode < totalEpisodes
                ? nextCountdown !== null
                  ? `Sonraki bölüm ${nextCountdown} saniye içinde açılacak.`
                  : "Sonraki bölüme geçebilirsin."
                : "Seri bitti. Kapatıp başka bir başlığa geçebilirsin."}
            </Text>
          </View>
          {episode < totalEpisodes ? (
            <PillButton
              label="Sonraki"
              solid
              onPress={() => {
                setNextCountdown(null);
                goToEpisode(episode + 1);
              }}
            />
          ) : (
            <PillButton label="Kapat" solid onPress={close} />
          )}
        </View>
      ) : null}

      {/* Paneller: Modal DEĞİL — aynı ağaçta mutlak konumlu katman (iOS'ta Modal + video çakışması). */}
      {panel !== "none" ? (
        <View style={styles.panelLayer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPanel("none")} />
          <View
            style={[
              styles.panel,
              {
                backgroundColor: "rgba(14,15,19,0.97)",
                borderColor: "rgba(255,255,255,0.12)",
                maxHeight: Math.round(height * 0.66),
                width: landscape ? Math.min(520, width - space.xl * 2) : width - space.lg * 2,
              },
            ]}
          >
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                {panel === "sources"
                  ? "Kaynaklar"
                  : panel === "speed"
                    ? "Oynatma hızı"
                    : panel === "subtitles"
                      ? "Altyazı"
                      : "Bölümler"}
              </Text>
              <Pressable onPress={() => setPanel("none")} hitSlop={12} accessibilityLabel="Kapat">
                <Text style={styles.panelClose}>Kapat</Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.panelBody}
            >
              {panel === "sources" ? (
                sources.length === 0 ? (
                  <Text style={styles.panelEmpty}>Kaynak yok.</Text>
                ) : (
                  sources.map((source, index) => (
                    <Pressable
                      key={`${source.url}-${index}`}
                      onPress={() => {
                        attemptsRef.current = 0;
                        setSourceIndex(index);
                        setPanel("none");
                        revealControls();
                      }}
                      style={({ pressed }) => [
                        styles.sheetRow,
                        {
                          borderColor:
                            index === sourceIndex ? palette.primary : "rgba(255,255,255,0.12)",
                          backgroundColor:
                            index === sourceIndex ? "rgba(255,255,255,0.08)" : "transparent",
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sheetRowTitle}>
                          {source.quality ?? prettyServer(source.server) ?? `Kaynak ${index + 1}`}
                        </Text>
                        <Text style={styles.sheetRowSub}>
                          {[prettyServer(source.server), sourceContentType(source).toUpperCase()]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      </View>
                      {index === sourceIndex ? <Check size={16} color={palette.primary} /> : null}
                    </Pressable>
                  ))
                )
              ) : null}

              {panel === "speed" ? (
                <View style={styles.chipGrid}>
                  {SPEEDS.map((value) => (
                    <Pressable
                      key={value}
                      onPress={() => applySpeed(value)}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          borderColor: speed === value ? palette.primary : "rgba(255,255,255,0.16)",
                          backgroundColor:
                            speed === value ? "rgba(255,255,255,0.1)" : "transparent",
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text style={styles.chipText}>{value}x</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {panel === "subtitles" ? (
                <View style={styles.chipGrid}>
                  <Pressable
                    onPress={() => {
                      setSubtitleIndex(-1);
                      setPanel("none");
                    }}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        borderColor:
                          subtitleIndex === -1 ? palette.primary : "rgba(255,255,255,0.16)",
                        backgroundColor:
                          subtitleIndex === -1 ? "rgba(255,255,255,0.1)" : "transparent",
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.chipText}>Kapalı</Text>
                  </Pressable>
                  {subtitleTracks.map((track, index) => (
                    <Pressable
                      key={`${track.label}-${index}`}
                      onPress={() => {
                        setSubtitleIndex(index);
                        setPanel("none");
                      }}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          borderColor:
                            subtitleIndex === index ? palette.primary : "rgba(255,255,255,0.16)",
                          backgroundColor:
                            subtitleIndex === index ? "rgba(255,255,255,0.1)" : "transparent",
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text style={styles.chipText}>{track.label || `Altyazı ${index + 1}`}</Text>
                    </Pressable>
                  ))}
                  {subtitleTracks.length === 0 ? (
                    <Text style={styles.panelEmpty}>Bu kaynakta ayrı altyazı dosyası yok.</Text>
                  ) : null}
                </View>
              ) : null}

              {panel === "episodes" ? (
                totalEpisodes === 0 ? (
                  <Text style={styles.panelEmpty}>Bölüm listesi yok.</Text>
                ) : (
                  <View style={styles.episodeGrid}>
                    {Array.from({ length: totalEpisodes }).map((_, index) => {
                      const number = index + 1;
                      const active = number === episode;
                      return (
                        <Pressable
                          key={number}
                          accessibilityRole="button"
                          accessibilityLabel={`${number}. bölüm`}
                          onPress={() => {
                            setPanel("none");
                            if (number !== episode) goToEpisode(number);
                          }}
                          style={({ pressed }) => [
                            styles.episodeTile,
                            {
                              borderColor: active ? palette.primary : "rgba(255,255,255,0.14)",
                              backgroundColor: active ? "rgba(255,255,255,0.1)" : "transparent",
                              opacity: pressed ? 0.7 : 1,
                            },
                          ]}
                        >
                          <Text style={[styles.episodeText, active && { color: "#ffffff" }]}>
                            {number}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )
              ) : null}
            </ScrollView>
          </View>
        </View>
      ) : null}

      {/* Yükleniyor göstergesi (kontroller gizliyken de görünür). */}
      {phase === "ready" && buffering && !finished ? (
        <View pointerEvents="none" style={styles.buffering}>
          <ActivityIndicator color="#ffffff" />
        </View>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*  Küçük yüzey parçaları — hepsi düz View/Pressable: video üstünde animasyon yok. */
/* -------------------------------------------------------------------------- */

function IconButton({
  children,
  onPress,
  label,
  large,
  small,
  active,
  accent,
}: {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
  large?: boolean;
  small?: boolean;
  active?: boolean;
  accent?: string;
}) {
  const size = large ? 48 : small ? 36 : 38;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: active ? 1.5 : 0,
          borderColor: active ? accent ?? "#ffffff" : "transparent",
          backgroundColor: pressed ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.13)",
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

function RoundButton({
  children,
  onPress,
  label,
  large,
}: {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
  large?: boolean;
}) {
  const size = large ? 84 : 68;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.roundButton,
        { width: size, height: size, borderRadius: size / 2, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

function PillButton({
  label,
  onPress,
  solid,
}: {
  label: string;
  onPress: () => void;
  solid?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: solid ? "#ffffff" : "transparent",
          borderColor: solid ? "#ffffff" : "rgba(255,255,255,0.45)",
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <Text style={[styles.pillText, { color: solid ? "#0a0a0c" : "#ffffff" }]}>{label}</Text>
    </Pressable>
  );
}

/** Belirsiz ilerleme çubuğu: kaynaklanıyor hissi, süre bilinmediği için. */
function LoadingSweep({ color }: { color: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((current) => (current + 1) % 6), 220);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={styles.sweepTrack}>
      <View style={[styles.sweepBar, { backgroundColor: color, marginLeft: step * 24 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },

  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: space.xl,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  title: {
    color: "#ffffff",
    fontFamily: font.semibold,
    fontSize: 15.5,
    letterSpacing: -0.2,
  },
  subtitle: {
    color: "rgba(255,255,255,0.66)",
    fontFamily: font.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  iconButton: { alignItems: "center", justifyContent: "center" },

  centerRow: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xxl,
  },
  roundButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(18,20,24,0.5)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  roundHint: {
    color: "rgba(255,255,255,0.7)",
    fontFamily: font.medium,
    fontSize: 9.5,
    marginTop: 1,
  },
  playButton: {
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  playButtonTV: { borderWidth: 3, borderColor: "rgba(255,255,255,0.35)" },

  bottomScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.xxl,
    gap: space.sm,
  },
  introPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  introText: { color: "#0a0a0c", fontFamily: font.semibold, fontSize: 12.5 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  timeText: {
    color: "rgba(255,255,255,0.82)",
    fontFamily: font.medium,
    fontSize: 11.5,
    minWidth: 42,
    textAlign: "center",
  },
  trackHit: { flex: 1, height: 30, justifyContent: "center" },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "visible",
  },
  trackFill: { position: "absolute", left: 0, top: 0, height: 4, borderRadius: 2 },
  knob: {
    position: "absolute",
    top: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
  },
  actionRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.xs },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    maxWidth: 190,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  actionPressed: { backgroundColor: "rgba(255,255,255,0.22)" },
  actionText: { color: "#ffffff", fontFamily: font.medium, fontSize: 12 },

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
    backgroundColor: "rgba(0,0,0,0.6)",
    overflow: "hidden",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: font.semibold,
  },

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
    maxWidth: 400,
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.xl,
    borderRadius: radius.sheet,
    backgroundColor: "rgba(12,13,17,0.9)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
  },
  stateTitle: {
    color: "#ffffff",
    fontFamily: font.semibold,
    fontSize: 14.5,
    textAlign: "center",
  },
  stateBody: {
    color: "rgba(255,255,255,0.6)",
    fontFamily: font.regular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  stateRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.xs },
  pill: {
    minHeight: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.field,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { fontFamily: font.semibold, fontSize: 13 },

  sweepTrack: {
    width: 140,
    height: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
    overflow: "hidden",
  },
  sweepBar: { width: 46, height: 3, borderRadius: 999 },

  buffering: {
    position: "absolute",
    right: space.lg,
    top: "48%",
  },

  nextCard: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: "rgba(12,13,17,0.92)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.14)",
  },
  nextTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 13.5 },

  finishedCard: {
    position: "absolute",
    left: space.lg,
    right: space.lg,
    bottom: 96,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: "rgba(12,13,17,0.94)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.14)",
  },
  finishedTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 13.5 },
  finishedBody: {
    color: "rgba(255,255,255,0.62)",
    fontFamily: font.regular,
    fontSize: 11.5,
    marginTop: 2,
  },

  panelLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  panel: {
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: space.sm,
  },
  panelTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 15 },
  panelClose: { color: "rgba(255,255,255,0.6)", fontFamily: font.medium, fontSize: 12.5 },
  panelBody: { gap: space.sm, paddingBottom: space.lg },
  panelEmpty: { color: "rgba(255,255,255,0.5)", fontFamily: font.regular, fontSize: 12.5 },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.field,
    borderWidth: 1,
  },
  sheetRowTitle: { color: "#ffffff", fontFamily: font.medium, fontSize: 13.5 },
  sheetRowSub: {
    color: "rgba(255,255,255,0.5)",
    fontFamily: font.regular,
    fontSize: 11,
    marginTop: 1,
  },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: {
    minWidth: 74,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { color: "#ffffff", fontFamily: font.semibold, fontSize: 13 },
  episodeGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  episodeTile: {
    width: 52,
    height: 46,
    borderRadius: radius.field,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  episodeText: { color: "rgba(255,255,255,0.72)", fontFamily: font.medium, fontSize: 13 },
});
