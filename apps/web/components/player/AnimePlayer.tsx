"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type Hls from "hls.js";
import {
  clearClientStream,
  readClientStream,
  writeClientStream,
  type ClientStream,
} from "@/lib/player/stream-cache";
import { requestQuestCheck } from "@/lib/core/quest-events";
import { VideoEnhancer, type EnhanceMode } from "@/lib/player/enhancer";
import { SubtitleOverlay } from "@/components/player/SubtitleOverlay";
import { cn } from "@/lib/core/cn";
import {
  Captions,
  Check,
  FastForward,
  Gauge,
  Loader2,
  Maximize,
  Minimize,
  MonitorPlay,
  Music2,
  Pause,
  Play,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipForward,
  Sparkles,
  TriangleAlert,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";

/**
 * SerialAnime oynatıcısı. Gömülü çerçeve yok: akış sunucudan (`/api/player/stream`) imzalı proxy
 * yoluyla gelir, HLS m3u8'ler hls.js ile çözülür. Kendi kontrol çubuğu, kalite seçimi, altyazı
 * seçimi, kaldığı yerden devam ve ilerleme kaydı burada.
 */

const SAVE_INTERVAL_MS = 15_000;
/** Kontroller bu süre sonra kendiliğinden gizlenir (oynatma sırasında). */
const CONTROLS_HIDE_MS = 3_200;
/** Tek dokunuşun çift dokunuştan ayrılması için beklenecek süre. */
const DOUBLE_TAP_MS = 320;
/** Dokunarak gizledikten hemen sonra fare hareketi kontrolleri geri açmasın. */
const HOVER_GRACE_MS = 400;

/** Kontrol düğmeleri: mobilde 40px, masaüstünde 36px dokunma alanı. */
const BTN =
  "grid size-10 shrink-0 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:bg-white/25 sm:size-9";
/** Bu süreden kısa "videolar" hoster'ın silinmiş/yer tutucu kaydıdır. */
const PLACEHOLDER_MAX_SECONDS = 6;

interface PlayerPrefs {
  /** İleri/geri sarma adımı (saniye). */
  seekStep: number;
  rate: number;
  autoSkipIntro: boolean;
  /** Cihaz içi WebGL görüntü motoru: kapalı / keskinleştir / keskinleştir + 60 fps. */
  enhance: EnhanceMode;
}

const PREFS_KEY = "serialanime.player.prefs";
const SEEK_STEPS = [3, 5, 10, 15, 30];
const RATES = [0.75, 1, 1.25, 1.5, 2];
const DEFAULT_PREFS: PlayerPrefs = { seekStep: 5, rate: 1, autoSkipIntro: false, enhance: "off" };
const ENHANCE_MODES: EnhanceMode[] = ["off", "sharp", "smooth"];

interface IntroData {
  intro: { start: number; end: number } | null;
  song: { title: string; spotifyUrl: string } | null;
}

function readPrefs(): PlayerPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
    return {
      seekStep: SEEK_STEPS.includes(Number(parsed.seekStep))
        ? Number(parsed.seekStep)
        : DEFAULT_PREFS.seekStep,
      rate: RATES.includes(Number(parsed.rate)) ? Number(parsed.rate) : DEFAULT_PREFS.rate,
      autoSkipIntro: parsed.autoSkipIntro === true,
      enhance: ENHANCE_MODES.includes(parsed.enhance as EnhanceMode)
        ? (parsed.enhance as EnhanceMode)
        : DEFAULT_PREFS.enhance,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Oyuncu tercihleri küçük bir dış depoda tutulur: localStorage'dan okuma efekt içinde setState
 * çağrısı gerektirmeden `useSyncExternalStore` ile yapılır.
 */
let prefsCache: PlayerPrefs | null = null;
const prefListeners = new Set<() => void>();

function prefsSnapshot(): PlayerPrefs {
  if (!prefsCache) prefsCache = readPrefs();
  return prefsCache;
}

function subscribePrefs(listener: () => void): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

function writePrefs(patch: Partial<PlayerPrefs>): void {
  prefsCache = { ...prefsSnapshot(), ...patch };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefsCache));
  } catch {
    /* depolama kapalıysa oturumluk kalır */
  }
  for (const listener of prefListeners) listener();
}

interface ApiSource {
  url: string;
  type: "hls" | "file";
  quality: string | null;
  server: string | null;
}

interface ApiSubtitle {
  url: string;
  label: string;
  lang: string;
}

interface StreamResponse {
  provider?: string;
  sources?: ApiSource[];
  subtitles?: ApiSubtitle[];
  expiresAt?: string;
  /** Köprü kaynak çözerken `"pending"` döner (202). */
  status?: string;
  error?: string;
}

/** Sayfadaki kaynak listesinin çizmesi için oynatıcının dışa verdiği bilgi. */
export interface PlayerSourceInfo {
  index: number;
  server: string | null;
  quality: string | null;
  bad: boolean;
  active: boolean;
}

interface AnimePlayerProps {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
  /** Kaynak listesi/seçim değiştikçe çağrılır; seçici sayfada çizilir. */
  onSourcesChange?: (sources: PlayerSourceInfo[]) => void;
  /** Sayfadan yapılan seçim; her seçimde `tick` artar. */
  sourceRequest?: { index: number; tick: number } | null;
}

type Phase = "loading" | "ready" | "error";

/**
 * Kaynak yoklaması: çalışan kaynak bulunur bulunmaz oynatma başlar, ölü sunucular için
 * harcanan toplam süre `PROBE_BUDGET_MS` ile sınırlıdır (kullanıcı uzun beklemez).
 */
const PROBE_TIMEOUT_MS = 3_000;

/** Yükleme katmanındaki tek metin. Aşama ayrıntısı kullanıcıya gösterilmez. */
const LOADING_COPY = "Kaynak bulunuyor";

/** Köprü kaynağı çözerken yoklama: 25 × 3 sn ≈ 75 saniye (daha fazla bekletmek yerine hata). */
const POLL_INTERVAL_MS = 3_000;
const MAX_RESOLVE_ATTEMPTS = 25;

const ERROR_COPY: Record<string, string> = {
  player_unconfigured: "Video kaynağı bağlanmamış. Sunucuda PLAYER_GITHUB_TOKEN tanımlı olmalı.",
  bridge_unavailable: "Kaynak çözücü başlatılamadı. Birkaç dakika sonra tekrar dene.",
  no_source: "Bu bölüm için Türkçe altyazılı kaynak bulunamadı.",
  forbidden: "Bu bölümü izlemek için yaş doğrulaması gerekiyor.",
  invalid_request: "Bölüm bilgisi geçersiz.",
  not_found: "Bölüm bulunamadı.",
};

/**
 * Tüm kaynakları AYNI ANDA yoklar ve en hızlı yanıt vereni listenin başına alır; kalanlar yedek
 * olarak durur. Sırayla denemek ilk kaynağın ağ hatasında 6 saniyeye kadar bekletiyordu.
 */
async function orderSourcesByHealth(list: ApiSource[]): Promise<ApiSource[]> {
  const results = await Promise.all(
    list.map(async (source, index) => {
      const started = performance.now();
      try {
        const response = await fetch(source.url, {
          cache: "no-store",
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        });
        void response.body?.cancel().catch(() => undefined);
        return { index, ok: response.ok, ms: performance.now() - started };
      } catch {
        return { index, ok: false, ms: Number.POSITIVE_INFINITY };
      }
    }),
  );
  const alive = results
    .filter((item) => item.ok)
    .sort((left, right) => left.ms - right.ms)
    .map((item) => item.index);
  const dead = results.filter((item) => !item.ok).map((item) => item.index);
  return [...alive, ...dead]
    .map((index) => list[index])
    .filter((source): source is ApiSource => source !== undefined);
}

/** Şarkı adı bulunamadığında doğrudan Spotify aramasını açan adres. */
function spotifySearchUrl(title: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} opening theme`)}`;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AnimePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
  onSourcesChange,
  sourceRequest,
}: AnimePlayerProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enhancerRef = useRef<VideoEnhancer | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [sources, setSources] = useState<ApiSource[]>([]);
  const [subtitles, setSubtitles] = useState<ApiSubtitle[]>([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [provider, setProvider] = useState<string | null>(null);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [levelIndex, setLevelIndex] = useState(-1);
  const [levels, setLevels] = useState<{ index: number; label: string }[]>([]);
  const [activeSubtitle, setActiveSubtitle] = useState(-1);
  const [menu, setMenu] = useState<null | "quality" | "subtitles" | "settings" | "sources">(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const prefs = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => DEFAULT_PREFS);
  const [intro, setIntro] = useState<{ start: number; end: number } | null>(null);
  const [song, setSong] = useState<{ title: string; spotifyUrl: string } | null>(null);
  const [embeddedSubs, setEmbeddedSubs] = useState<{ label: string; lang: string }[]>([]);
  const [badSources, setBadSources] = useState<number[]>([]);

  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);
  const resumedRef = useRef(false);
  const positionRef = useRef(initialPositionSec);
  const durationRef = useRef(0);
  const lastSavedRef = useRef(0);
  const questNudgedRef = useRef(false);
  const badRef = useRef<Set<number>>(new Set());
  const sourcesRef = useRef<ApiSource[]>([]);

  useEffect(() => {
    sourcesRef.current = sources;
  }, [sources]);

  /* ------------------------------------------- kaynak listesini sayfaya ver */

  const sourcesCallbackRef = useRef(onSourcesChange);
  useEffect(() => {
    sourcesCallbackRef.current = onSourcesChange;
  }, [onSourcesChange]);

  useEffect(() => {
    sourcesCallbackRef.current?.(
      sources.map((source, index) => ({
        index,
        server: source.server,
        quality: source.quality,
        bad: badRef.current.has(index),
        active: index === sourceIndex,
      })),
    );
  }, [sources, sourceIndex, badSources]);

  /* Sayfadaki listeden kaynak seçimi */
  const requestTick = sourceRequest?.tick ?? 0;
  useEffect(() => {
    if (!sourceRequest) return;
    const { index } = sourceRequest;
    if (index < 0 || index >= sourcesRef.current.length) return;
    if (badRef.current.has(index)) return;
    setSourceIndex(index);
  }, [requestTick, sourceRequest]);

  /* --------------------------------------------------------- tercihler */

  const updatePrefs = useCallback((patch: Partial<PlayerPrefs>) => writePrefs(patch), []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = prefs.rate;
  }, [prefs.rate, sourceIndex, phase]);

  /* ------------------------------------------------- cihaz içi görüntü motoru */

  useEffect(() => {
    if (prefs.enhance === "off") return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const enhancer = new VideoEnhancer(canvas, video);
    const ok = enhancer.setMode(prefs.enhance);
    enhancerRef.current = enhancer;
    // WebGL2 yoksa motor sessizce kapanır; video normal şekilde görünür.
    if (!ok) writePrefs({ enhance: "off" });

    return () => {
      enhancer.dispose();
      enhancerRef.current = null;
    };
  }, [prefs.enhance, phase, sourceIndex]);

  /* ------------------------------------------------------------- intro */

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/player/intro?animeId=${animeId}&episode=${episodeNumber}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: IntroData | null) => {
        if (data?.intro) setIntro(data.intro);
        if (data?.song) setSong(data.song);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [animeId, episodeNumber]);

  /* ------------------------------------------------ bozuk kaynak takibi */

  const markSourceBad = useCallback(
    (index: number) => {
      if (badRef.current.has(index)) return;
      badRef.current.add(index);
      setBadSources(Array.from(badRef.current));
      // Sunucuya bildir: imzalı jeton çözülüp kaynak önbellekten düşürülür.
      const source = sourcesRef.current[index];
      const token = source ? new URLSearchParams(source.url.split("?")[1] ?? "").get("t") : null;
      if (!token) return;
      void fetch("/api/player/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId, episode: episodeNumber, token }),
      }).catch(() => undefined);
    },
    [animeId, episodeNumber],
  );

  /** Sıradaki sağlam kaynağa geçer; kalmadıysa hatayı gösterir. */
  const advanceSource = useCallback(
    (from: number, reason: string) => {
      const next = sources.findIndex((_, index) => index > from && !badRef.current.has(index));
      if (next !== -1) {
        setSourceIndex(next);
        return true;
      }
      setMessage(reason);
      setPhase("error");
      return false;
    },
    [sources],
  );

  /* ---------------------------------------------------------------- kaynak */

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let timer: number | null = null;
    let attempts = 0;

    /** Türkçe altyazı izlerini getirir; kaynak hazır olduktan sonra arka planda çalışır. */
    const fetchSubtitles = async (): Promise<ApiSubtitle[]> => {
      try {
        const response = await fetch(
          `/api/player/subtitles?animeId=${animeId}&episode=${episodeNumber}`,
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );
        if (!response.ok) return [];
        const data = (await response.json().catch(() => null)) as {
          subtitles?: ApiSubtitle[];
        } | null;
        return Array.isArray(data?.subtitles) ? data.subtitles : [];
      } catch {
        return [];
      }
    };

    /** Kaynak listesini sağlık sırasına koyup oynatıcıyı hazır duruma geçirir. */
    const applyStream = async (stream: ClientStream, subtitleCache: boolean): Promise<void> => {
      setMessage(LOADING_COPY);
      const ordered = await orderSourcesByHealth(stream.sources);
      if (cancelled) return;

      badRef.current = new Set();
      setBadSources([]);
      setSources(ordered);
      setProvider(stream.provider);
      setSourceIndex(0);
      setSubtitles(stream.subtitles);
      setMessage(null);
      setPhase("ready");

      if (subtitleCache && stream.subtitles.length === 0) {
        const subs = await fetchSubtitles();
        if (cancelled || subs.length === 0) return;
        setSubtitles(subs);
        writeClientStream(animeId, episodeNumber, { ...stream, subtitles: subs });
      }
    };

    // Kullanıcı "yeniden dene" derse eski kayıt atılır; aksi halde kaynak yeniden aranmaz.
    if (reloadKey !== 0) clearClientStream(animeId, episodeNumber);
    // Aynı bölüm bu sekmede daha önce açıldıysa kaynak yeniden aranmaz.
    const cached = reloadKey === 0 ? readClientStream(animeId, episodeNumber) : null;
    if (cached) {
      void applyStream(cached, true).catch(() => undefined);
      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    const request = async (): Promise<void> => {
      attempts += 1;
      const response = await fetch(
        `/api/player/stream?animeId=${animeId}&episode=${episodeNumber}`,
        {
          signal: controller.signal,
          cache: "no-store",
        },
      );
      const data = (await response.json().catch(() => null)) as StreamResponse | null;
      if (cancelled) return;

      // Kaynak GitHub Actions'ta çözülüyorsa 202 döner; hazır olana kadar kısa aralıklarla sorulur.
      if (response.status === 202 || data?.status === "pending") {
        if (attempts >= MAX_RESOLVE_ATTEMPTS) {
          setPhase("error");
          setMessage("Kaynak zamanında hazırlanamadı. Birkaç dakika sonra tekrar dene.");
          return;
        }
        // Tek bir mesaj: kullanıcıya deneme sayısı gösterilmez, "tekrar deneniyor" denmez.
        setMessage(LOADING_COPY);
        timer = window.setTimeout(() => {
          void request().catch(() => undefined);
        }, POLL_INTERVAL_MS);
        return;
      }

      const playable = data?.sources ?? [];
      if (!response.ok || playable.length === 0) {
        setPhase("error");
        setMessage((data?.error && ERROR_COPY[data.error]) || "Video kaynağı alınamadı.");
        return;
      }

      const stream: ClientStream = {
        provider: data?.provider ?? null,
        sources: playable,
        subtitles: data?.subtitles ?? [],
        expiresAt: data?.expiresAt ?? new Date(Date.now() + 30 * 60_000).toISOString(),
      };
      writeClientStream(animeId, episodeNumber, stream);
      await applyStream(stream, true);
    };

    void request().catch((error: unknown) => {
      if (cancelled || (error instanceof DOMException && error.name === "AbortError")) return;
      setPhase("error");
      setMessage("Video kaynağına ulaşılamadı.");
    });

    return () => {
      cancelled = true;
      controller.abort();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [animeId, episodeNumber, reloadKey]);

  /* ------------------------------------------------------------------ HLS */

  useEffect(() => {
    const video = videoRef.current;
    const source = sources[sourceIndex];
    if (!video || !source || phase !== "ready") return;

    let disposed = false;
    let hls: Hls | null = null;
    let networkRetries = 0;
    let mediaRetries = 0;
    let failed = false;

    /**
     * Kaynak açılamazsa sıradaki sunucuya geçilir (kaynak listesi sağlıklı olanlara göre
     * sıralanmıştır). Böylece ölü CDN yüzünden oynatıcı sonsuza dek "yükleniyor" durumunda kalmaz.
     */
    const failSource = (reason: string) => {
      if (failed || disposed) return;
      failed = true;
      markSourceBad(sourceIndex);
      advanceSource(sourceIndex, reason);
    };

    const onVideoError = () => failSource("Bu bölümdeki kaynaklar oynatılamadı.");
    video.addEventListener("error", onVideoError);

    if (source.type === "file") {
      video.src = source.url;
      return () => {
        video.removeEventListener("error", onVideoError);
        video.removeAttribute("src");
        video.load();
      };
    }

    void (async () => {
      const { default: HlsPlayer } = await import("hls.js");
      if (disposed) return;

      if (HlsPlayer.isSupported()) {
        hls = new HlsPlayer({
          enableWorker: true,
          lowLatencyMode: false,
          // Mobilde ve küçük ekranda gereksiz 1080p indirip donmayı önler: seviye oynatıcı boyutuna göre
          // sınırlanır, tampon kısa tutulur, parça hatalarında hızlıca yeniden denenir.
          capLevelToPlayerSize: true,
          testBandwidth: false,
          startFragPrefetch: true,
          abrEwmaDefaultEstimate: 800_000,
          maxBufferLength: 24,
          maxMaxBufferLength: 60,
          maxBufferSize: 30 * 1000 * 1000,
          backBufferLength: 30,
          // Ölü kaynakta uzun süre beklemek yerine hızlıca yedek kaynağa geçilir.
          manifestLoadingTimeOut: 8_000,
          manifestLoadingMaxRetry: 1,
          levelLoadingTimeOut: 8_000,
          levelLoadingMaxRetry: 3,
          levelLoadingRetryDelay: 400,
          fragLoadingMaxRetry: 4,
          fragLoadingRetryDelay: 300,
          fragLoadingMaxRetryTimeout: 8_000,
          appendErrorMaxRetry: 3,
          nudgeMaxRetry: 5,
        });
        hlsRef.current = hls;
        hls.loadSource(source.url);
        hls.attachMedia(video);
        hls.on(HlsPlayer.Events.MANIFEST_PARSED, () => {
          setLevels(
            (hls?.levels ?? []).map((level, index) => ({
              index,
              label: level.height
                ? `${level.height}p`
                : `${Math.round((level.bitrate ?? 0) / 1000)} kb/s`,
            })),
          );
          setLevelIndex(-1);
          setEmbeddedSubs(
            (hls?.subtitleTracks ?? []).map((track, index) => ({
              label: track.name || track.lang || `Altyazı ${index + 1}`,
              lang: track.lang || "und",
            })),
          );
        });
        hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
          if (!data.fatal || failed) return;
          // Yedek kaynak varsa ağ hatasında hiç beklenmez.
          if (
            data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR &&
            sourceIndex + 1 < sources.length
          ) {
            failSource("Bu bölümdeki kaynaklar oynatılamadı.");
            return;
          }
          // Ağ/kod çözme hatalarında kısa süre toparlanma denenir; olmazsa hata gösterilir.
          if (data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR && networkRetries < 2) {
            networkRetries += 1;
            hls?.startLoad();
            return;
          }
          if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
            mediaRetries += 1;
            hls?.recoverMediaError();
            return;
          }
          failSource("Bu bölümdeki kaynaklar oynatılamadı.");
        });
        return;
      }

      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = source.url;
        return;
      }

      setMessage("Tarayıcı bu video biçimini desteklemiyor.");
      setPhase("error");
    })().catch(() => {
      if (disposed) return;
      failSource("Oynatıcı yüklenemedi.");
    });

    return () => {
      disposed = true;
      video.removeEventListener("error", onVideoError);
      hls?.destroy();
      hlsRef.current = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [sources, sourceIndex, phase, markSourceBad, advanceSource]);

  /* ------------------------------------------- silinmiş video (yer tutucu) */

  useEffect(() => {
    if (phase !== "ready" || !started) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    if (duration > PLACEHOLDER_MAX_SECONDS) return;
    // 5 saniyelik "video" hoster'ın silinmiş kaydıdır: işaretle ve sıradakine geç.
    markSourceBad(sourceIndex);
    advanceSource(sourceIndex, "Bu bölümdeki kaynaklar oynatılamadı.");
  }, [duration, phase, started, sourceIndex, markSourceBad, advanceSource]);

  /* ------------------------------------------------ introyu otomatik atla */

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !intro || !prefs.autoSkipIntro) return;
    if (currentTime < intro.start || currentTime > intro.end - 1) return;
    video.currentTime = intro.end;
  }, [currentTime, intro, prefs.autoSkipIntro]);

  /* ----------------------------------------------------- otomatik oynatma */

  const firstSourceRef = useRef(true);

  // Yedek kaynağa geçildiğinde yeni akışın da kendiliğinden başlaması gerekir.
  useEffect(() => {
    if (firstSourceRef.current) {
      firstSourceRef.current = false;
      return;
    }
    setStarted(false);
  }, [sourceIndex]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || phase !== "ready" || started) return;

    let cancelled = false;

    // Tarayıcılar sesli otomatik oynatmayı engelleyebilir: engellenirse sessize alınıp tekrar denenir.
    // O da olmazsa "Oynat" katmanı kalır, kullanıcı bir dokunuşla başlatır.
    const start = async () => {
      if (cancelled) return;
      try {
        await video.play();
        if (!cancelled) setStarted(true);
        return;
      } catch {
        /* sesli otomatik oynatma engellendi */
      }
      try {
        video.muted = true;
        await video.play();
        if (cancelled) return;
        setMuted(true);
        setStarted(true);
      } catch {
        /* kullanıcı dokunmalı */
      }
    };

    if (video.readyState >= 3) void start();
    else video.addEventListener("canplay", start, { once: true });

    return () => {
      cancelled = true;
      video.removeEventListener("canplay", start);
    };
  }, [phase, started, sources, sourceIndex, reloadKey]);

  /* --------------------------------------------------------- ilerleme kaydı */

  const persist = useCallback(
    (force = false) => {
      const positionSec = Math.floor(positionRef.current);
      const durationSec = Math.floor(durationRef.current);
      if (!signedIn || positionSec < 1 || durationSec <= 1) return;
      if (!force && Date.now() - lastSavedRef.current < SAVE_INTERVAL_MS) return;
      void fetch("/api/progress", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ animeId, episode: episodeNumber, positionSec, durationSec }),
      })
        .then(() => {
          // İzleme görevi eşiği aşıldığında kutlamayı beklemeden tetikle.
          if (!questNudgedRef.current && positionSec / durationSec >= 0.8) {
            questNudgedRef.current = true;
            requestQuestCheck();
          }
        })
        .catch(() => undefined);
      lastSavedRef.current = Date.now();
    },
    [animeId, episodeNumber, signedIn],
  );

  useEffect(() => {
    // Sekme gizlenince ve bileşen kalkarken kaydet (mobilde uygulama değiştirme dâhil).
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persist(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      persist(true);
    };
  }, [persist]);

  /* ------------------------------------------------------------ kontroller */

  const [seekFlash, setSeekFlash] = useState<{ dir: -1 | 1; id: number } | null>(null);
  const tapRef = useRef(0);

  /**
   * Basılı tut → geçici hızlı oynatma.
   * Parmak ekranda kalınca oynatma hızı en az 2×'e çıkar; parmak kalkınca seçili hıza döner.
   * Kısa dokunuşlar (kontrol aç/kapat, çift dokunuşla sarma) etkilenmez.
   */
  const [holdRate, setHoldRate] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdActiveRef = useRef(false);
  const suppressTapRef = useRef(false);

  const flashSeek = useCallback((dir: -1 | 1) => {
    const id = Date.now();
    setSeekFlash({ dir, id });
    window.setTimeout(() => {
      setSeekFlash((current) => (current && current.id === id ? null : current));
    }, 700);
  }, []);

  const hoveringRef = useRef(false);
  const hiddenAtRef = useRef(0);
  const visibleAtTapRef = useRef(true);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (hoveringRef.current) return;
      if (!videoRef.current?.paused) setControlsVisible(false);
    }, CONTROLS_HIDE_MS);
  }, []);

  /** Kontrol çubuğunun üzerindeyken gizlenmeyi durdurur. */
  const keepControls = useCallback(() => {
    hoveringRef.current = true;
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setControlsVisible(true);
  }, []);

  /** Fareyle oynatıcı üzerinde gezinmek kontrolleri geri getirir; dokunarak gizlemeden hemen sonra değil. */
  const handleHover = useCallback(() => {
    if (performance.now() - hiddenAtRef.current < HOVER_GRACE_MS) return;
    if (!hideTimer.current) showControls();
  }, [showControls]);

  useEffect(
    () => () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    },
    [],
  );

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, []);

  const seekTo = useCallback((value: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(value)) return;
    const max = Number.isFinite(video.duration) ? video.duration : value;
    video.currentTime = Math.min(Math.max(value, 0), max);
  }, []);

  const skipBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (video) seekTo(video.currentTime + delta);
    },
    [seekTo],
  );

  /**
   * Dokunma yüzeyi: tek dokunuş yalnızca kontrolleri açar/kapatır (videoyu durdurmaz),
   * aynı yarıya çift dokunuş ileri/geri sarar.
   */
  const startHold = useCallback(() => {
    if (phase !== "ready" || !started || menu !== null) return;
    const video = videoRef.current;
    if (!video || video.paused) return;
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdActiveRef.current = true;
      suppressTapRef.current = true;
      video.playbackRate = Math.max(2, prefs.rate);
      setHoldRate(true);
    }, 320);
  }, [menu, phase, prefs.rate, started]);

  const endHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!holdActiveRef.current) return;
    holdActiveRef.current = false;
    if (videoRef.current) videoRef.current.playbackRate = prefs.rate;
    setHoldRate(false);
    // Sarma sayacı temizlenir: basılı tutma çift dokunuş sayılmaz.
    tapRef.current = 0;
  }, [prefs.rate]);

  useEffect(
    () => () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    },
    [],
  );

  const handleSurfaceTap = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (suppressTapRef.current) {
        suppressTapRef.current = false;
        return;
      }
      if (phase !== "ready" || !started) return;
      // Düğme, bağlantı ve menülere dokunuşlar kendi işini görür.
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input")) return;
      const shell = shellRef.current;
      if (!shell) return;
      const rect = shell.getBoundingClientRect();
      const side: -1 | 1 = event.clientX - rect.left < rect.width / 2 ? -1 : 1;
      const now = performance.now();
      if (now - tapRef.current < DOUBLE_TAP_MS) {
        tapRef.current = 0;
        skipBy(side * prefs.seekStep);
        flashSeek(side);
        showControls();
        return;
      }
      tapRef.current = now;
      // Tek dokunuş videoyu durdurmaz: yalnızca kontrolleri açar ya da kapatır.
      // Kapatma kararı dokunuş anındaki duruma göre verilir (pointerdown bunu kaydediyor).
      if (visibleAtTapRef.current) {
        if (!videoRef.current?.paused) {
          hiddenAtRef.current = performance.now();
          if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
          hideTimer.current = null;
          setControlsVisible(false);
        }
      } else {
        showControls();
      }
    },
    [flashSeek, phase, prefs.seekStep, showControls, skipBy, started],
  );

  const changeVolume = useCallback((next: number) => {
    const video = videoRef.current;
    if (!video) return;
    const value = Math.min(Math.max(next, 0), 1);
    video.volume = value;
    video.muted = value === 0;
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
  }, []);

  const toggleFullscreen = useCallback(() => {
    const shell = shellRef.current;
    const video = videoRef.current;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (shell?.requestFullscreen) {
      void shell.requestFullscreen().catch(() => undefined);
      return;
    }
    (
      video as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    )?.webkitEnterFullscreen?.();
  }, []);

  const togglePip = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => undefined);
      return;
    }
    if (document.pictureInPictureEnabled)
      void video.requestPictureInPicture().catch(() => undefined);
  }, []);

  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const selectLevel = useCallback((index: number) => {
    setLevelIndex(index);
    // -1 = otomatik (hls.js kendi ölçer).
    if (hlsRef.current) hlsRef.current.currentLevel = index;
    setMenu(null);
  }, []);

  const selectSubtitle = useCallback((index: number) => {
    setActiveSubtitle(index);
    setMenu(null);
  }, []);

  /* Altyazı izlerini seçime göre aç/kapat (API altyazıları + akışa gömülü altyazılar). */
  const applySubtitleSelection = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const apiCount = subtitles.length;
    const tracks = video.textTracks;
    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index];
      if (!track) continue;
      const shouldShow = index === activeSubtitle && index < apiCount;
      try {
        track.mode = shouldShow ? "showing" : "disabled";
      } catch {
        // İz henüz yüklenmediyse bir sonraki denemede ayarlanır.
      }
    }
    const hls = hlsRef.current;
    if (hls) {
      const embedded = activeSubtitle >= apiCount ? activeSubtitle - apiCount : -1;
      hls.subtitleDisplay = embedded !== -1;
      hls.subtitleTrack = embedded;
    }
  }, [activeSubtitle, subtitles.length]);

  useEffect(() => {
    applySubtitleSelection();
    // <track> öğeleri ve HLS'in kendi izleri bir tık sonra hazır olabilir: kısa bir tekrar deneme.
    const timer = window.setTimeout(applySubtitleSelection, 180);
    return () => window.clearTimeout(timer);
  }, [applySubtitleSelection, phase, sourceIndex]);

  /* --------------------------------------------------------------- olaylar */

  function handleLoadedMetadata() {
    const video = videoRef.current;
    if (!video) return;
    setDuration(video.duration || 0);
    durationRef.current = video.duration || 0;
    if (
      !resumedRef.current &&
      initialPositionSec > 5 &&
      (!video.duration || initialPositionSec < video.duration - 10)
    ) {
      video.currentTime = initialPositionSec;
    }
    resumedRef.current = true;
  }

  function handleTimeUpdate() {
    const video = videoRef.current;
    if (!video) return;
    positionRef.current = video.currentTime;
    setCurrentTime(video.currentTime);
    if (Number.isFinite(video.duration)) {
      durationRef.current = video.duration;
      setDuration(video.duration);
    }
    persist();
    try {
      const ranges = video.buffered;
      setBuffered(ranges.length > 0 ? ranges.end(ranges.length - 1) : 0);
    } catch {
      /* buffered okunamazsa çubuk sabit kalır */
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const video = videoRef.current;
    if (!video) return;
    switch (event.key) {
      case " ":
      case "k":
        event.preventDefault();
        togglePlay();
        break;
      case "ArrowLeft":
        event.preventDefault();
        skipBy(-prefs.seekStep);
        break;
      case "ArrowRight":
        event.preventDefault();
        skipBy(prefs.seekStep);
        break;
      case "ArrowUp":
        event.preventDefault();
        changeVolume(video.volume + 0.1);
        break;
      case "ArrowDown":
        event.preventDefault();
        changeVolume(video.volume - 0.1);
        break;
      case "m":
        event.preventDefault();
        toggleMute();
        break;
      case "f":
        event.preventDefault();
        toggleFullscreen();
        break;
      case "Escape":
        setMenu(null);
        break;
      default:
        return;
    }
    showControls();
  }

  /* ----------------------------------------------------------------- görünüm */

  const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min((buffered / duration) * 100, 100) : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const activeQuality =
    levelIndex === -1
      ? "Otomatik"
      : (levels.find((level) => level.index === levelIndex)?.label ?? "Otomatik");
  const activeSource = sources[sourceIndex] ?? null;
  const healthySources = sources
    .map((source, index) => ({ ...source, index }))
    .filter((source) => !badSources.includes(source.index));
  const subtitleOptions = [
    ...subtitles.map((subtitle) => ({ label: subtitle.label, lang: subtitle.lang })),
    ...embeddedSubs.map((track) => ({ label: track.label, lang: track.lang })),
  ];
  const subtitleLabel =
    activeSubtitle === -1 ? "Kapalı" : (subtitleOptions[activeSubtitle]?.label ?? "Kapalı");
  const controlled = controlsVisible || !playing || menu !== null || !started;

  return (
    <div
      ref={shellRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerMove={handleHover}
      onPointerUp={(event) => {
        endHold();
        handleSurfaceTap(event);
      }}
      onPointerDown={(event) => {
        visibleAtTapRef.current = controlsVisible;
        // Ortadaki oynat/geri/ileri düğmelerine basış hızlandırma sayılmaz.
        if ((event.target as HTMLElement | null)?.closest("button")) return;
        startHold();
      }}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onPointerEnter={handleHover}
      onFocus={showControls}
      aria-label={`${title} ${episodeNumber}. bölüm oynatıcısı`}
      className="group/player relative aspect-video max-h-[calc(100dvh-9rem)] w-full select-none overflow-hidden rounded-xl bg-black outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:max-w-none [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none [&::backdrop]:bg-black"
    >
      <video
        ref={videoRef}
        poster={posterUrl ?? undefined}
        playsInline
        preload="metadata"
        className={cn(
          "size-full bg-black object-contain",
          prefs.enhance !== "off" && "opacity-0",
        )}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onProgress={handleTimeUpdate}
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          showControls();
        }}
        onPause={() => {
          setPlaying(false);
          setControlsVisible(true);
          persist(true);
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onEnded={() => {
          setPlaying(false);
          persist(true);
          // Süresi birkaç saniye olan "video" silinmiş kaynaktır: otomatik geç.
          if (
            Number.isFinite(durationRef.current) &&
            durationRef.current > 0 &&
            durationRef.current <= PLACEHOLDER_MAX_SECONDS
          ) {
            markSourceBad(sourceIndex);
            advanceSource(sourceIndex, "Bu bölümdeki kaynaklar oynatılamadı.");
          }
        }}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume);
          setMuted(event.currentTarget.muted);
        }}
      >
        {subtitles.map((subtitle) => (
          <track
            key={subtitle.url}
            kind="subtitles"
            src={subtitle.url}
            srcLang={subtitle.lang}
            label={subtitle.label}
            onLoad={applySubtitleSelection}
          />
        ))}
      </video>

      {/* Cihaz içi WebGL görüntü motoru: kareler keskinleştirilerek ve harmanlanarak bu tuvale çizilir. */}
      {prefs.enhance !== "off" ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] size-full"
        />
      ) : null}

      {/* Tuval videoyu kapladığı için tarayıcının altyazı katmanı görünmez: altyazıyı sayfaya bas. */}
      {prefs.enhance !== "off" ? (
        <SubtitleOverlay
          url={activeSubtitle >= 0 && activeSubtitle < subtitles.length ? (subtitles[activeSubtitle]?.url ?? null) : null}
          currentTime={currentTime}
        />
      ) : null}

      {/* Basılı tutma: geçici hız göstergesi */}
      {holdRate ? (
        <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
          <FastForward className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
          {Math.max(2, prefs.rate)}× hız
        </div>
      ) : null}

      {/* Çift dokunuş geri bildirimi */}
      {seekFlash ? (
        <div
          key={seekFlash.id}
          className={`pointer-events-none absolute inset-y-0 z-20 grid w-1/2 place-items-center ${
            seekFlash.dir === -1 ? "left-0" : "right-0"
          }`}
        >
          <span className="flex flex-col items-center gap-1 rounded-2xl bg-black/60 px-5 py-3 text-white shadow-lg backdrop-blur-sm">
            {seekFlash.dir === -1 ? (
              <RotateCcw className="size-6" aria-hidden="true" />
            ) : (
              <RotateCw className="size-6" aria-hidden="true" />
            )}
            <span className="text-sm font-bold tabular-nums">
              {seekFlash.dir === -1 ? "−" : "+"}
              {prefs.seekStep} sn
            </span>
          </span>
        </div>
      ) : null}

      {/* Yükleniyor: tek satır metin + ince ilerleme çubuğu */}
      {phase === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 grid place-items-center bg-black/75 px-6 text-center"
        >
          <div className="flex max-w-full flex-col items-center gap-4 text-white/90">
            <div className="flex items-center gap-3">
              <p className="text-sm font-medium tracking-tight">{message ?? LOADING_COPY}</p>
              <span className="player-loading-bar" aria-hidden="true" />
            </div>
            <p className="max-w-[22rem] truncate text-xs text-white/45">
              {title} · {episodeNumber}. bölüm
            </p>
          </div>
        </div>
      ) : null}

      {/* Hata */}
      {phase === "error" ? (
        <div className="absolute inset-0 grid place-items-center bg-black/80 px-6 text-center">
          <div className="flex max-w-sm flex-col items-center gap-3 text-white">
            <span className="grid size-11 place-items-center rounded-full bg-white/10">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold">{message ?? "Video oynatılamadı."}</p>
            <button
              type="button"
              onClick={() => {
                setReloadKey((value) => value + 1);
                setPhase("loading");
                setMessage(null);
              }}
              className="mt-1 inline-flex h-9 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-black transition-opacity hover:opacity-90"
            >
              <RotateCw className="size-4" aria-hidden="true" />
              Tekrar dene
            </button>
          </div>
        </div>
      ) : null}

      {/* Başlatma katmanı */}
      {phase === "ready" && !started ? (
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            void videoRef.current?.play().catch(() => undefined);
          }}
          className="absolute inset-0 z-20 grid place-items-center bg-gradient-to-t from-black/70 via-black/20 to-black/40"
          aria-label="Oynat"
        >
          <span className="flex flex-col items-center gap-3">
            <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-150 group-hover/player:scale-105">
              <Play className="size-7 translate-x-0.5 fill-current" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white/80">
              Oynatmak için dokun
            </span>
          </span>
        </button>
      ) : null}

      {/* Tamponlanıyor */}
      {phase === "ready" && started && waiting && playing ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <Loader2 className="size-7 animate-spin text-white/80" aria-hidden="true" />
        </div>
      ) : null}

      {/*
        Merkez kontrolleri — Netflix/YouTube düzeni: ekrana dokununca ortada oynat/durdur,
        sağında ileri sar, solunda geri sar. Düğmeler dokunma yüzeyinden olayı alır; tek dokunuş
        videoyu durdurmaz, yalnızca bu katmanı açıp kapatır.
      */}
      {phase === "ready" && started && controlled ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-9 sm:gap-14">
          <button
            type="button"
            onClick={() => {
              skipBy(-prefs.seekStep);
              flashSeek(-1);
              showControls();
            }}
            aria-label={`${prefs.seekStep} saniye geri sar`}
            className="pointer-events-auto flex flex-col items-center gap-1 rounded-full text-white/95 outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <span className="grid size-12 place-items-center rounded-full bg-black/45 backdrop-blur-sm transition-colors hover:bg-black/65">
              <RotateCcw className="size-6" aria-hidden="true" />
            </span>
            <span className="text-[0.66rem] font-semibold tabular-nums text-white/80">
              −{prefs.seekStep} sn
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              togglePlay();
              showControls();
            }}
            aria-label={playing ? "Duraklat" : "Oynat"}
            className="pointer-events-auto grid size-[4.25rem] place-items-center rounded-full bg-white/90 text-black shadow-lg outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {playing ? (
              <Pause className="size-8 fill-current" aria-hidden="true" />
            ) : (
              <Play className="size-8 translate-x-0.5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              skipBy(prefs.seekStep);
              flashSeek(1);
              showControls();
            }}
            aria-label={`${prefs.seekStep} saniye ileri sar`}
            className="pointer-events-auto flex flex-col items-center gap-1 rounded-full text-white/95 outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <span className="grid size-12 place-items-center rounded-full bg-black/45 backdrop-blur-sm transition-colors hover:bg-black/65">
              <RotateCw className="size-6" aria-hidden="true" />
            </span>
            <span className="text-[0.66rem] font-semibold tabular-nums text-white/80">
              +{prefs.seekStep} sn
            </span>
          </button>
        </div>
      ) : null}

      {/* Ayar menüleri */}
      {menu ? (
        <button
          type="button"
          className="absolute inset-0 z-20 cursor-default"
          onClick={() => setMenu(null)}
          aria-label="Menüyü kapat"
        />
      ) : null}

      {menu === "sources" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-[min(14rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kaynak
          </p>
          {healthySources.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/50">Kaynak bulunamadı.</p>
          ) : (
            healthySources.map((source) => (
              <button
                key={source.index}
                type="button"
                onClick={() => {
                  setSourceIndex(source.index);
                  setMenu(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">
                    {source.server ?? `Kaynak ${source.index + 1}`}
                  </span>
                  <span className="text-[0.68rem] text-white/55">
                    {source.quality ?? "kalite bilinmiyor"}
                  </span>
                </span>
                {source.index === sourceIndex ? (
                  <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      {menu === "quality" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 w-44 overflow-hidden rounded-xl border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kalite
          </p>
          <button
            type="button"
            onClick={() => selectLevel(-1)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10"
          >
            Otomatik
            {levelIndex === -1 ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {levels.map((level) => (
            <button
              key={level.index}
              type="button"
              onClick={() => selectLevel(level.index)}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10"
            >
              {level.label}
              {levelIndex === level.index ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {menu === "subtitles" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-52 overflow-y-auto rounded-xl border border-white/15 bg-black/90 p-1 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-3 py-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Altyazı
          </p>
          <button
            type="button"
            onClick={() => selectSubtitle(-1)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10"
          >
            Kapalı
            {activeSubtitle === -1 ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>
          {subtitleOptions.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/50">Bu kaynakta altyazı bulunamadı.</p>
          ) : (
            subtitleOptions.map((option, index) => (
              <button
                key={`${option.label}-${index}`}
                type="button"
                onClick={() => selectSubtitle(index)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
              >
                {option.label}
                {activeSubtitle === index ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      {menu === "settings" ? (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] right-2 z-40 max-h-[60%] w-[min(19rem,calc(100%-1rem))] overflow-y-auto rounded-xl border border-white/15 bg-black/90 p-2 text-white shadow-lg backdrop-blur sm:right-3">
          <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Oynatma hızı
          </p>
          <div className="mb-2 flex flex-wrap gap-1 px-1">
            {RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => updatePrefs({ rate })}
                aria-pressed={prefs.rate === rate}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.rate === rate
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
          <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Atla adımı
          </p>
          <div className="mb-2 flex flex-wrap gap-1 px-1">
            {SEEK_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => updatePrefs({ seekStep: step })}
                aria-pressed={prefs.seekStep === step}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.seekStep === step
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {step}s
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => updatePrefs({ autoSkipIntro: !prefs.autoSkipIntro })}
            aria-pressed={prefs.autoSkipIntro}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/10"
          >
            İntroyu otomatik atla
            {prefs.autoSkipIntro ? (
              <Check className="size-4 text-primary" aria-hidden="true" />
            ) : null}
          </button>

          <p className="px-1 pb-1 pt-2 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Görüntü motoru (cihaz içi)
          </p>
          <div className="mb-1 flex flex-wrap gap-1 px-1">
            {ENHANCE_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updatePrefs({ enhance: mode })}
                aria-pressed={prefs.enhance === mode}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  prefs.enhance === mode
                    ? "bg-white text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {mode === "off" ? "Kapalı" : mode === "sharp" ? "Keskinleştir" : "Keskin + 60 fps"}
              </button>
            ))}
          </div>
          <p className="px-1 pb-2 text-[0.68rem] leading-relaxed text-white/45">
            Görüntü cihazın GPU&apos;sunda keskinleştirilir; akıcı mod ekranı 60 Hz&apos;de harmanlayarak titremeyi azaltır.
            Cihaz zorlanırsa kapat.
          </p>

          {/* Dar ekranda kaynak ve kalite seçimi burada; geniş ekranda kontrol çubuğunda ayrı düğmeler var. */}
          <p className="px-1 pb-1 pt-2 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
            Kaynak
          </p>
          <div className="mb-2 flex flex-col gap-0.5 px-1">
            {healthySources.length === 0 ? (
              <p className="text-xs text-white/50">Kaynak bulunamadı.</p>
            ) : (
              healthySources.map((source) => (
                <button
                  key={source.index}
                  type="button"
                  onClick={() => {
                    setSourceIndex(source.index);
                    setMenu(null);
                  }}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/10"
                >
                  <span className="truncate">
                    {source.server ?? `Kaynak ${source.index + 1}`}
                    <span className="ml-1.5 text-[0.7rem] text-white/50">
                      {source.quality ?? ""}
                    </span>
                  </span>
                  {source.index === sourceIndex ? (
                    <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              ))
            )}
          </div>

          {levels.length > 0 ? (
            <>
              <p className="px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wide text-white/50">
                Kalite
              </p>
              <div className="flex flex-wrap gap-1 px-1">
                <button
                  type="button"
                  onClick={() => selectLevel(-1)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    levelIndex === -1
                      ? "bg-white text-black"
                      : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  Otomatik
                </button>
                {levels.map((level) => (
                  <button
                    key={level.index}
                    type="button"
                    onClick={() => selectLevel(level.index)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      levelIndex === level.index
                        ? "bg-white text-black"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                    }`}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {/* İntro aralığında çıkan atla / şarkı düğmeleri */}
      {phase === "ready" &&
      started &&
      intro &&
      currentTime >= intro.start &&
      currentTime < intro.end - 2 ? (
        <div className="absolute left-1/2 top-2.5 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 sm:top-3 sm:gap-2">
          <button
            type="button"
            onClick={() => seekTo(intro.end)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-3 py-1.5 text-[0.72rem] font-bold text-black shadow-[0_10px_28px_rgba(0,0,0,.45)] transition-transform duration-150 hover:scale-[1.03] sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <SkipForward className="size-4" aria-hidden="true" />
            İntroyu atla
          </button>
          <a
            href={song?.spotifyUrl ?? spotifySearchUrl(title)}
            target="_blank"
            rel="noreferrer"
            title={
              song
                ? `${song.title} — Spotify'da aç`
                : `${title} opening — Spotify'da ara (şarkı adı henüz bilinmiyor)`
            }
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-black/75 px-3 py-1.5 text-[0.72rem] font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,.45)] backdrop-blur transition-colors hover:bg-black/90 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Music2 className="size-4" aria-hidden="true" />
            {song ? "İntro şarkısı" : "Şarkıyı ara"}
          </a>
        </div>
      ) : null}

      {/* Duraklatıldığında ortada büyük oynat düğmesi */}
      {phase === "ready" && started && !playing && !waiting && menu === null ? (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Oynat"
          className="absolute inset-0 z-20 grid place-items-center bg-black/25"
        >
          <span className="grid size-16 place-items-center rounded-full bg-white/95 text-black shadow-[0_12px_32px_rgba(0,0,0,.55)] transition-transform duration-150 hover:scale-105">
            <Play className="size-7 translate-x-0.5 fill-current" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Tarayıcı sesli otomatik oynatmayı engellediğinde video sessiz başlar; fark edilsin. */}
      {phase === "ready" && started && muted ? (
        <button
          type="button"
          onClick={toggleMute}
          className="absolute right-2.5 top-2.5 z-30 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-black/85"
        >
          <VolumeX className="size-3.5" aria-hidden="true" />
          Sesi aç
        </button>
      ) : null}

      {/* Kontrol çubuğu */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-12 transition-opacity duration-200 sm:px-4 sm:pb-3 ${
          controlled ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onPointerEnter={keepControls}
        onPointerLeave={() => {
          hoveringRef.current = false;
          showControls();
        }}
      >
        <div className="group/bar relative mb-2 h-1.5 w-full rounded-full bg-white/20 transition-[height] duration-150 hover:h-2 sm:mb-2 sm:h-1">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white/35"
            style={{ width: `${bufferedPercent}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary"
            style={{ width: `${progress}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgba(0,0,0,.25)] transition-transform duration-150 group-hover/bar:scale-110"
            style={{ left: `${progress}%` }}
          />
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.5}
            value={currentTime}
            onChange={(event) => seekTo(Number(event.target.value))}
            aria-label="İlerleme"
            aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
            className="absolute inset-x-0 -top-3.5 z-10 h-8 w-full cursor-pointer touch-none appearance-none bg-transparent opacity-0 sm:-top-2 sm:h-5"
          />
        </div>

        <div className="flex items-center gap-0.5 text-white sm:gap-1">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Duraklat" : "Oynat"}
            className={BTN}
          >
            {playing ? (
              <Pause className="size-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="size-5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => skipBy(-prefs.seekStep)}
            aria-label={`${prefs.seekStep} saniye geri`}
            className={BTN}
          >
            <RotateCcw className="size-4.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => skipBy(prefs.seekStep)}
            aria-label={`${prefs.seekStep} saniye ileri`}
            className={BTN}
          >
            <RotateCw className="size-4.5" aria-hidden="true" />
          </button>

          <span className="ml-0.5 shrink-0 text-[0.7rem] font-semibold tabular-nums text-white/85 sm:ml-1.5 sm:text-xs">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {provider ? (
              <span className="mr-1 hidden rounded-full bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-white/70 sm:inline">
                {provider}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => updatePrefs({ enhance: prefs.enhance === "off" ? "sharp" : "off" })}
              aria-label={`Görüntü iyileştirme: ${prefs.enhance === "off" ? "kapalı" : "açık"}`}
              aria-pressed={prefs.enhance !== "off"}
              className={cn(BTN, prefs.enhance !== "off" && "text-primary")}
            >
              <Sparkles className="size-4.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMenu(menu === "subtitles" ? null : "subtitles")}
              aria-label={`Altyazı: ${subtitleLabel}`}
              aria-pressed={activeSubtitle !== -1}
              className={BTN}
            >
              <Captions className="size-4.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMenu(menu === "settings" ? null : "settings")}
              aria-label={`Oynatıcı ayarları · ${prefs.rate}x · ${prefs.seekStep}s`}
              aria-pressed={menu === "settings"}
              className={BTN}
            >
              <Gauge className="size-4.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMenu(menu === "sources" ? null : "sources")}
              aria-label={`Kaynak: ${activeSource?.server ?? "bilinmiyor"}${activeSource?.quality ? ` ${activeSource.quality}` : ""}`}
              aria-pressed={menu === "sources"}
              className="hidden h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:bg-white/25 sm:flex sm:h-9"
            >
              <MonitorPlay className="size-4.5" aria-hidden="true" />
              <span className="hidden max-w-[6.5rem] truncate text-[0.7rem] font-semibold text-white/85 lg:inline">
                {activeSource?.server ?? "Kaynak"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMenu(menu === "quality" ? null : "quality")}
              aria-label={`Kalite: ${activeQuality}`}
              className="hidden h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:bg-white/25 sm:flex sm:h-9"
            >
              <Settings2 className="size-4.5" aria-hidden="true" />
              <span className="hidden text-[0.7rem] font-semibold text-white/80 sm:inline">
                {activeQuality}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`${BTN} hidden sm:grid`}
            >
              <VolumeIcon className="size-4.5" aria-hidden="true" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => changeVolume(Number(event.target.value))}
              aria-label="Ses düzeyi"
              className="hidden h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/30 accent-accent sm:block"
            />

            <button
              type="button"
              onClick={togglePip}
              aria-label="Küçük pencere"
              className={`${BTN} hidden sm:grid`}
            >
              <PictureInPicture2 className="size-4.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Tam ekrandan çık" : "Tam ekran"}
              className={BTN}
            >
              {isFullscreen ? (
                <Minimize className="size-4.5" aria-hidden="true" />
              ) : (
                <Maximize className="size-4.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
