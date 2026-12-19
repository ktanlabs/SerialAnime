"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type Hls from "hls.js";
import {
  clearClientStream,
  readClientStream,
  writeClientStream,
  type ClientStream,
} from "@/lib/player/stream-cache";
import { requestQuestCheck } from "@/lib/core/quest-events";
import { isNativeApp, lockLandscape, unlockOrientation, hideStatusBar, showStatusBar, hapticImpact } from "@/lib/platform/capacitor";
import {
  DEFAULT_PREFS,
  prefsSnapshot,
  subscribePrefs,
  writePrefs,
  type PlayerPrefs,
} from "@/lib/player/prefs";
import {
  ERROR_COPY,
  LOADING_COPY,
  MAX_RESOLVE_ATTEMPTS,
  POLL_INTERVAL_MS,
  type ApiSource,
  type ApiSubtitle,
  type IntroData,
  type StreamResponse,
  type VerifiedSong,
} from "@/lib/player/sources";
import type { TimeSegment } from "@/lib/player/segments";

/** Sayfadaki kaynak listesinin çizmesi için oynatıcının dışa verdiği bilgi. */
export interface PlayerSourceInfo {
  index: number;
  server: string | null;
  quality: string | null;
  bad: boolean;
  active: boolean;
}

export interface PlayerEngineOptions {
  animeId: number;
  episodeNumber: number;
  signedIn: boolean;
  initialPositionSec: number;
  /** Dışarıdan verilen video referansı (oda ile izle paylaşımı için). */
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  /** Kaynak listesi/seçim değiştikçe çağrılır; seçici sayfada çizilir. */
  onSourcesChange?: (sources: PlayerSourceInfo[]) => void;
  /** Sayfadan yapılan seçim; her seçimde `tick` artar. */
  sourceRequest?: { index: number; tick: number } | null;
  /** Bölüm bitince teklif edilecek sıradaki bölüm; yoksa (son bölüm) geçiş katmanı çıkmaz. */
  nextEpisode?: { number: number; href: string } | null;
  /** Tam ekran durumu değiştiğinde üst katman (stacking context) güncellenir. */
  onFullscreenChange?: (fullscreen: boolean) => void;
}

type Phase = "loading" | "ready" | "error";

const SAVE_INTERVAL_MS = 15_000;
/** Kontroller bu süre sonra kendiliğinden gizlenir (oynatma sırasında). */
const CONTROLS_HIDE_MS = 3_200;
/** Tek dokunuşun çift dokunuştan ayrılması için beklenecek süre. */
const DOUBLE_TAP_MS = 320;
/** Dokunarak gizledikten hemen sonra fare hareketi kontrolleri geri açmasın. */
const HOVER_GRACE_MS = 400;

/** Bu süreden kısa "videolar" hoster'ın silinmiş/yer tutucu kaydıdır. */
const PLACEHOLDER_MAX_SECONDS = 6;
/** Bölüm bitince sıradaki bölüme geçmeden önceki geri sayım. */
const AUTOPLAY_COUNTDOWN_SEC = 5;

/**
 * Oynatıcının motoru: ağ, HLS, ilerleme kaydı, otomatik oynatma, kontrollerin durumu ve
 * klavye/dokunma girdisi burada. Görünüm `PlayerSurface`, `PlayerMenus` ve `PlayerControls`
 * tarafındadır; bu kanca yalnızca durum ve davranış üretir.
 */
export function usePlayerEngine({
  animeId,
  episodeNumber,
  signedIn,
  initialPositionSec,
  videoRef: externalVideoRef,
  onSourcesChange,
  sourceRequest,
  nextEpisode = null,
  onFullscreenChange,
}: PlayerEngineOptions) {
  const router = useRouter();
  const shellRef = useRef<HTMLDivElement>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = (externalVideoRef ?? internalVideoRef) as React.RefObject<HTMLVideoElement | null>;

  const [reloadKey, setReloadKey] = useState(0);
  const autoRescanRef = useRef(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [sources, setSources] = useState<ApiSource[]>([]);
  const [subtitles, setSubtitles] = useState<ApiSubtitle[]>([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [provider, setProvider] = useState<string | null>(null);
  /** Türkçe kaynak yok: yabancı dilli kaynak oynatılıyor, altyazı öne çıkarılır. */
  const [foreign, setForeign] = useState(false);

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
  /** Bölüm bitti ve sıradaki bölüm teklifi açık. */
  const [upNext, setUpNext] = useState(false);
  const [upNextLeft, setUpNextLeft] = useState(AUTOPLAY_COUNTDOWN_SEC);

  const prefs = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => DEFAULT_PREFS);
  const [intro, setIntro] = useState<TimeSegment | null>(null);
  const [outro, setOutro] = useState<TimeSegment | null>(null);
  const [introSong, setIntroSong] = useState<VerifiedSong | null>(null);
  const [outroSong, setOutroSong] = useState<VerifiedSong | null>(null);
  const autoSkippedIntroRef = useRef(false);
  const [embeddedSubs, setEmbeddedSubs] = useState<{ label: string; lang: string }[]>([]);
  const [badSources, setBadSources] = useState<number[]>([]);

  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);
  /** Bekleyen tek dokunuş zamanlayıcısı (çift dokunuş kararı verilene kadar). */
  const tapTimerRef = useRef<number | null>(null);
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

  /*
   * Medya öğesi sürümü.
   *
   * Tam ekranda oynatıcı `document.body`ye taşınır (portal). Aynı React ağacı başka bir
   * kapsayıcıya taşındığında React alt ağacı yeniden kurar: `<video>` ve `<canvas>` yeni
   * öğeler olur. Motorun durumu (kaynak listesi, `phase`, `started`) korunur ama ağ
   * efektleri yeniden çalışmadığı için yeni video boş kalırdı. Bu sayaç, medya öğesi her
   * yeniden bağlandığında ilgili efektleri tetikler; oynatma konumu da geri yüklenir.
   */
  const [mediaEpoch, setMediaEpoch] = useState(0);
  const wasPlayingRef = useRef(false);
  const videoMountedRef = useRef(false);

  // İlk bağlanmada sayaç artmaz: akış yalnızca bir kez yüklenir. Sayaç, öğe yeniden
  // kurulduğunda (tam ekran aç/kapat) artar.
  // eslint-disable-next-line react-hooks/immutability -- ref geri çağrısı render sonrası video öğesini bağlar
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (!element) return;
    // Perde koruması bir kez açılır: hız değişiminde ses motoru yeniden kurulmasın.
    try {
      element.preservesPitch = true;
      (element as HTMLVideoElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
    } catch {
      /* eski WebView */
    }
    if (videoMountedRef.current) setMediaEpoch((epoch) => epoch + 1);
    videoMountedRef.current = true;
  }, []);

  /* --------------------------------------------------- intro / outro / song */

  useEffect(() => {
    const controller = new AbortController();
    autoSkippedIntroRef.current = false;

    void fetch(`/api/player/intro?animeId=${animeId}&episode=${episodeNumber}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: IntroData | null) => {
        if (controller.signal.aborted) return;
        if (!data) {
          setIntro(null);
          setOutro(null);
          setIntroSong(null);
          setOutroSong(null);
          return;
        }
        setIntro(data.intro ?? null);
        setOutro(data.outro ?? null);
        const verifiedIntro =
          data.introSong?.verified && data.introSong.title.trim()
            ? data.introSong
            : data.song?.verified && data.song.title.trim()
              ? data.song
              : null;
        const verifiedOutro =
          data.outroSong?.verified && data.outroSong.title.trim()
            ? data.outroSong
            : null;
        setIntroSong(verifiedIntro);
        setOutroSong(verifiedOutro);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setIntro(null);
        setOutro(null);
        setIntroSong(null);
        setOutroSong(null);
      });
    return () => controller.abort();
  }, [animeId, episodeNumber]);

  /* ------------------------------------------------ bozuk kaynak takibi */

  const markSourceBad = useCallback(
    (index: number) => {
      if (badRef.current.has(index)) return;
      badRef.current.add(index);
      setBadSources(Array.from(badRef.current));
      // Sunucuya bildir: imzalı jeton çözülüp kaynak önbellekten düşürülür.
      // Kaynak hatası çoğu zaman geçici/ağ kaynaklıdır; tek kullanıcı bildirimiyle global önbelleği
      // bozmamak için sunucuya rapor gönderilmez. Oynatıcı yerelde yedek kaynağa geçer.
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
      // Tüm kaynaklar bozuk: bir kez otomatik yeniden tara; çoğu durumda bu "yeniden dene"yi otomatikleştirir.
      if (autoRescanRef.current < 1) {
        autoRescanRef.current += 1;
        setPhase("loading");
        setMessage(LOADING_COPY);
        setReloadKey((value) => value + 1);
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
      if (cancelled) return;

      badRef.current = new Set();
      setBadSources([]);
      setSources(stream.sources);
      setProvider(stream.provider);
      setForeign(stream.foreign === true);
      setSourceIndex(0);
      setSubtitles(stream.subtitles);
      // Yabancı kaynakta altyazı hazırsa doğrudan açılır: kullanıcı menüde aramak zorunda kalmaz.
      if (stream.foreign === true && stream.subtitles.length > 0) setActiveSubtitle(0);
      setMessage(null);
      setPhase("ready");

      if (subtitleCache && stream.subtitles.length === 0) {
        const subs = await fetchSubtitles();
        if (cancelled || subs.length === 0) return;
        setSubtitles(subs);
        if (stream.foreign === true) setActiveSubtitle(0);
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

    let streamRetries = 0;
    const request = async (): Promise<void> => {
      attempts += 1;
      let response: Response;
      try {
        response = await fetch(
          `/api/player/stream?animeId=${animeId}&episode=${episodeNumber}${reloadKey !== 0 ? "&fresh=1" : ""}`,
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );
      } catch (error) {
        if (cancelled || (error instanceof DOMException && error.name === "AbortError")) return;
        // Ağ kısa süreli kopmuş olabilir: kullanıcıya hata göstermeden birkaç kez dene.
        if (streamRetries < 2) {
          streamRetries += 1;
          setPhase("loading");
          setMessage(LOADING_COPY);
          timer = window.setTimeout(() => {
            void request().catch(() => undefined);
          }, 650 * streamRetries);
          return;
        }
        throw error;
      }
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
      const retryable = data?.error === "no_source" || response.status >= 500;
      if ((!response.ok || playable.length === 0) && retryable && streamRetries < 2) {
        // Kaynak çözücü geçici olarak boş döndüyse hemen hata verme; kısa bir aradan sonra yeniden dene.
        streamRetries += 1;
        setPhase("loading");
        setMessage(LOADING_COPY);
        timer = window.setTimeout(() => {
          void request().catch(() => undefined);
        }, 650 * streamRetries);
        return;
      }
      if (!response.ok || playable.length === 0) {
        setPhase("error");
        setMessage((data?.error && ERROR_COPY[data.error]) || "Video kaynağı alınamadı.");
        return;
      }

      const stream: ClientStream = {
        provider: data?.provider ?? null,
        sources: playable,
        subtitles: data?.subtitles ?? [],
        foreign: data?.foreign === true,
        expiresAt: data?.expiresAt ?? new Date(Date.now() + 30 * 60_000).toISOString(),
      };
      writeClientStream(animeId, episodeNumber, stream);
      await applyStream(stream, true);
    };

    void request().catch((error: unknown) => {
      if (cancelled || (error instanceof DOMException && error.name === "AbortError")) return;
      setPhase("error");
      setMessage("Video kaynağına ulaşılamadı. Tekrar dene.");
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
    let fileRetries = 0;
    let retryTimer = 0;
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

    // Tek dosyalı kaynakta geçici ağ kesintisi kaynağı ölü ilan etmesin: önce aynı adresi tazele.
    const onVideoError = () => {
      if (failed || disposed) return;
      if (source.type === "file" && fileRetries < 2) {
        fileRetries += 1;
        retryTimer = window.setTimeout(() => {
          if (disposed) return;
          try {
            video.load();
            void video.play().catch(() => undefined);
          } catch {
            failSource("Bu bölümdeki kaynaklar oynatılamadı.");
          }
        }, 450 * fileRetries);
        return;
      }
      failSource("Bu bölümdeki kaynaklar oynatılamadı.");
    };
    video.addEventListener("error", onVideoError);

    if (source.type === "file") {
      video.src = source.url;
      return () => {
        disposed = true;
        window.clearTimeout(retryTimer);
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
          // Yavaş bağlantıda ileriye geniş tampon tutulur; ABR düşük tahminle başlayıp parça hızına
          // göre yükselir. Böylece 1080p'ye erken atlayıp takılma yaşanmaz.
          capLevelToPlayerSize: true,
          testBandwidth: false,
          startFragPrefetch: true,
          abrEwmaDefaultEstimate: 750_000,
          abrBandWidthFactor: 0.9,
          abrBandWidthUpFactor: 0.7,
          maxBufferLength: 45,
          maxMaxBufferLength: 120,
          maxBufferSize: 80 * 1000 * 1000,
          backBufferLength: 60,
          maxBufferHole: 0.5,
          highBufferWatchdogPeriod: 1,
          // Kısa kopmalarda hemen kaynak değiştirme; parçayı birkaç kez yeniden iste.
          manifestLoadingTimeOut: 12_000,
          manifestLoadingMaxRetry: 3,
          levelLoadingTimeOut: 12_000,
          levelLoadingMaxRetry: 4,
          levelLoadingRetryDelay: 500,
          fragLoadingTimeOut: 20_000,
          fragLoadingMaxRetry: 6,
          fragLoadingRetryDelay: 500,
          fragLoadingMaxRetryTimeout: 12_000,
          appendErrorMaxRetry: 5,
          nudgeMaxRetry: 6,
        });
        hlsRef.current = hls;
        hls.attachMedia(video);
        hls.loadSource(source.url);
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
          // Ağ hatalarında hemen kaynak değiştirme: kısa aralıklarla birkaç kez yeniden yükle.
          if (data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR) {
            if (networkRetries < 4) {
              networkRetries += 1;
              window.clearTimeout(retryTimer);
              retryTimer = window.setTimeout(() => {
                if (!disposed) hls?.startLoad();
              }, 450 * networkRetries);
              return;
            }
            failSource("Bu bölümdeki kaynaklar oynatılamadı.");
            return;
          }
          if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR && mediaRetries < 3) {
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
      window.clearTimeout(retryTimer);
      video.removeEventListener("error", onVideoError);
      hls?.destroy();
      hlsRef.current = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [sources, sourceIndex, phase, markSourceBad, advanceSource, mediaEpoch]);

  /*
   * Medya yeniden bağlandı (tam ekran aç/kapat): kaldığı yerden devam et.
   * Portal taşıması `<video>` öğesini yeniler; süre, ses ve konum sıfırlanır.
   */
  useEffect(() => {
    const video = videoRef.current;
    if (!video || mediaEpoch === 0 || phase !== "ready") return;
    const resumeAt = positionRef.current;
    const apply = () => {
      if (resumeAt > 1 && Number.isFinite(video.duration) && resumeAt < video.duration - 1) {
        try {
          video.currentTime = resumeAt;
        } catch {
          /* konum yazılamazsa baştan oynar */
        }
      }
      if (wasPlayingRef.current) void video.play().catch(() => undefined);
    };
    if (video.readyState >= 1) apply();
    else video.addEventListener("loadedmetadata", apply, { once: true });
    return () => video.removeEventListener("loadedmetadata", apply);
  }, [mediaEpoch, phase]);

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
    if (!video || !intro || !prefs.autoSkipIntro || autoSkippedIntroRef.current) return;
    if (currentTime < intro.start || currentTime > intro.end - 1) return;
    autoSkippedIntroRef.current = true;
    video.currentTime = intro.end;
  }, [currentTime, intro, prefs.autoSkipIntro]);

  /* -------------------------------------------- sonraki bölüme otomatik geç */

  const nextHref = nextEpisode?.href ?? null;
  /** Yönlendirme bir kez yapılır: yeni sayfa gelene kadar efekt yeniden çalışabilir. */
  const navigatingRef = useRef(false);

  useEffect(() => {
    if (!upNext || !nextHref || !prefs.autoplayNextEpisode) return;
    if (upNextLeft <= 0) {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      router.push(nextHref);
      return;
    }
    // Geri sayım duraklatma/iptal ile kesilebilir; kalan saniye ekranda görünür.
    const timer = window.setTimeout(() => setUpNextLeft((left) => left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [upNext, upNextLeft, nextHref, prefs.autoplayNextEpisode, router]);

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
      hideTimer.current = null;
      if (hoveringRef.current) return;
      if (!videoRef.current?.paused) {
        hiddenAtRef.current = performance.now();
        setControlsVisible(false);
      }
    }, CONTROLS_HIDE_MS);
  }, []);

  /** Kontrol çubuğunun üzerindeyken gizlenmeyi durdurur. */
  const keepControls = useCallback(() => {
    hoveringRef.current = true;
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setControlsVisible(true);
  }, []);

  /** Kontrol çubuğundan çıkınca gizlenme yeniden başlar. */
  const releaseControls = useCallback(() => {
    hoveringRef.current = false;
    showControls();
  }, [showControls]);

  /**
   * Fareyle oynatıcı üzerinde gezinmek kontrolleri geri getirir; dokunarak gizlemeden hemen sonra
   * değil. Dokunmatik hareketler (parmak basılı tutma, çift dokunuş) arayüzü AÇMAZ.
   */
  const handleHover = useCallback(
    (event?: React.PointerEvent<HTMLDivElement>) => {
      if (event?.pointerType === "touch") return;
      if (performance.now() - hiddenAtRef.current < HOVER_GRACE_MS) return;
      if (!hideTimer.current) showControls();
    },
    [showControls],
  );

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

  /** Hata katmanındaki "Tekrar dene": kaynak önbelleği atılıp akış yeniden istenir. */
  const retry = useCallback(() => {
    autoRescanRef.current = 0;
    setReloadKey((value) => value + 1);
    setPhase("loading");
    setMessage(null);
  }, []);

  // İnternet geri geldiğinde hata ekranında kullanıcıyı bekletmeden kaynağı yeniden dene.
  useEffect(() => {
    const onOnline = () => {
      if (phase === "error") retry();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [phase, retry]);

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
      // Bekleyen tek dokunuş varsa iptal: basılı tutma arayüzü açmaz.
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      tapRef.current = 0;
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
      // Hız değişimi React çiziminden önce, tek seferde uygulanır; ekran güncellemesi aynı karede
      // bitirilir. Böylece basılı tutmaya geçerken ek kare gecikmesi ve mikro takılma oluşmaz.
      const current = videoRef.current;
      if (current) current.playbackRate = Math.max(2, prefs.rate);
      setControlsVisible(false);
      setHoldRate(true);
    }, 300);
  }, [menu, phase, prefs.rate, started]);

  const endHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!holdActiveRef.current) return;
    holdActiveRef.current = false;
    const current = videoRef.current;
    if (current) current.playbackRate = prefs.rate;
    setHoldRate(false);
    // Sarma sayacı temizlenir: basılı tutma çift dokunuş sayılmaz.
    tapRef.current = 0;
  }, [prefs.rate]);

  useEffect(
    () => () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    },
    [],
  );

  /*
   * Tek dokunuşun arayüzü açması/ kapatması, çift dokunuş kararı verilene kadar bekler
   * (`DOUBLE_TAP_MS`). Böylece ilk dokunuşta arayüz açılıp hemen kapanmaz: çift dokunuş ve
   * basılı tutma arayüzü hiç göstermez.
   */
  const toggleControlsFromTap = useCallback(() => {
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
  }, [showControls]);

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

      if (tapTimerRef.current !== null && now - tapRef.current < DOUBLE_TAP_MS) {
        // Çift dokunuş: bekleyen tek dokunuş iptal, yalnızca sar. Arayüz açılmaz.
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
        tapRef.current = 0;
        skipBy(side * prefs.seekStep);
        flashSeek(side);
        return;
      }

      // Önceki bekleyen tek dokunuş varsa hemen uygulanır (üçüncü dokunuş gibi).
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
        toggleControlsFromTap();
      }
      tapRef.current = now;
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null;
        tapRef.current = 0;
        toggleControlsFromTap();
      }, DOUBLE_TAP_MS);
    },
    [flashSeek, phase, prefs.seekStep, skipBy, started, toggleControlsFromTap],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      visibleAtTapRef.current = controlsVisible;
      // Ortadaki oynat/geri/ileri düğmelerine basış hızlandırma sayılmaz.
      if ((event.target as HTMLElement | null)?.closest("button")) return;
      startHold();
    },
    [controlsVisible, startHold],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      endHold();
      handleSurfaceTap(event);
    },
    [endHold, handleSurfaceTap],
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
    // Capacitor uygulaması: iOS native oynatıcısını açma. Sayfa içi tam ekran + yatay yön.
    if (isNativeApp()) {
      void hapticImpact("medium");
      if (isFullscreen) {
        setIsFullscreen(false);
        document.body.style.overflow = "";
        document.documentElement.classList.remove("player-fullscreen");
        void unlockOrientation();
        void showStatusBar();
      } else {
        setIsFullscreen(true);
        document.body.style.overflow = "hidden";
        document.documentElement.classList.add("player-fullscreen");
        void lockLandscape();
        void hideStatusBar();
      }
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    const enterFallback = () => {
      // iOS Safari / native API yok: sayfa içi tam ekrana düşülür.
      setIsFullscreen(true);
      document.body.style.overflow = "hidden";
      document.documentElement.classList.add("player-fullscreen");
    };
    if (isFullscreen) {
      // Sayfa içi tam ekrandan çıkış (tarayıcı fullscreenElement göstermez).
      setIsFullscreen(false);
      document.body.style.overflow = "";
      document.documentElement.classList.remove("player-fullscreen");
      return;
    }
    if (shell?.requestFullscreen) {
      void shell.requestFullscreen().catch(() => enterFallback());
      return;
    }
    enterFallback();
  }, [isFullscreen]);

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

  // Native tam ekranda yön/status çubuğu kilidi güvenilir şekilde uygulansın.
  useEffect(() => {
    if (!isNativeApp()) return;
    if (isFullscreen) {
      void lockLandscape();
      void hideStatusBar();
      const timers = [300, 800].map((delay) => window.setTimeout(() => void hideStatusBar(), delay));
      return () => timers.forEach((timer) => window.clearTimeout(timer));
    }
    void unlockOrientation();
    const timers = [150, 500].map((delay) => window.setTimeout(() => void showStatusBar(), delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [isFullscreen]);

  useEffect(() => {
    if (!isNativeApp() || !isFullscreen) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void hideStatusBar();
        window.setTimeout(() => void hideStatusBar(), 300);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isFullscreen]);

  useEffect(() => {
    const sync = () => {
      const active = document.fullscreenElement !== null;
      setIsFullscreen(active);
      document.body.style.overflow = active ? "hidden" : "";
      document.documentElement.classList.toggle("player-fullscreen", active);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // Tam ekran bilgisini üst taşıyıcı katmana (GlobalPlayerLayer) bildir.
  const fsCallbackRef = useRef(onFullscreenChange);
  useEffect(() => {
    fsCallbackRef.current = onFullscreenChange;
  }, [onFullscreenChange]);
  useEffect(() => {
    fsCallbackRef.current?.(isFullscreen);
  }, [isFullscreen]);

  /* Tam ekrandayken başka bir bölüme geçilirse sayfa kilidi ve yön kilidi açık kalmasın. */
  useEffect(
    () => () => {
      document.body.style.overflow = "";
      document.documentElement.classList.remove("player-fullscreen");
      if (isNativeApp()) {
        void unlockOrientation();
        void showStatusBar();
      }
    },
    [],
  );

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

  /** Sayfadaki kaynak seçicisinden gelen seçim. */
  const selectSource = useCallback((index: number) => {
    setSourceIndex(index);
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

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setDuration(video.duration || 0);
    durationRef.current = video.duration || 0;
    // İlk açılışta kaydedilmiş konum, tam ekran geçişlerinde son izlenen konum geri yüklenir.
    const resumeTarget = resumedRef.current ? positionRef.current : initialPositionSec;
    if (resumeTarget > 5 && (!video.duration || resumeTarget < video.duration - 10)) {
      try {
        video.currentTime = resumeTarget;
      } catch {
        /* konum yazılamazsa baştan oynar */
      }
    }
    resumedRef.current = true;
  }, [initialPositionSec]);

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    positionRef.current = video.currentTime;
    setCurrentTime(video.currentTime);
    if (Number.isFinite(video.duration)) {
      durationRef.current = video.duration;
      setDuration((current) => (Math.abs(current - video.duration) < 0.05 ? current : video.duration));
    }
    persist();
    try {
      const ranges = video.buffered;
      const end = ranges.length > 0 ? ranges.end(ranges.length - 1) : 0;
      setBuffered((current) => (Math.abs(current - end) < 0.25 ? current : end));
    } catch {
      /* buffered okunamazsa çubuk sabit kalır */
    }
  }, [persist]);

  const handlePlay = useCallback(() => {
    setPlaying(true);
    setStarted(true);
    wasPlayingRef.current = true;
    // Kullanıcı geri dönüp yeniden oynattıysa sıradaki bölüm teklifi kapanır.
    setUpNext(false);
    showControls();
  }, [showControls]);

  const handlePause = useCallback(() => {
    setPlaying(false);
    wasPlayingRef.current = false;
    setControlsVisible(true);
    persist(true);
  }, [persist]);

  const handleWaiting = useCallback(() => setWaiting(true), []);
  const handlePlaying = useCallback(() => {
    setWaiting(false);
    // Oynatma gerçekten başladıysa sonraki geçici ağ hataları için otomatik kurtarma hakkı yenilenir.
    // 5 saniyelik yer tutucu "video" bunu tetiklemez; yoksa otomatik yeniden tarama sonsuz döngüye girer.
    if (durationRef.current > PLACEHOLDER_MAX_SECONDS) autoRescanRef.current = 0;
  }, []);
  const handleSeeking = useCallback(() => setWaiting(true), []);
  const handleSeeked = useCallback(() => {
    setWaiting(false);
    const video = videoRef.current;
    if (!video) return;
    positionRef.current = video.currentTime;
    setCurrentTime(video.currentTime);
  }, []);

  const handleEnded = useCallback(() => {
    setPlaying(false);
    wasPlayingRef.current = false;
    persist(true);
    // Süresi birkaç saniye olan "video" silinmiş kaynaktır: otomatik geç.
    if (
      Number.isFinite(durationRef.current) &&
      durationRef.current > 0 &&
      durationRef.current <= PLACEHOLDER_MAX_SECONDS
    ) {
      markSourceBad(sourceIndex);
      advanceSource(sourceIndex, "Bu bölümdeki kaynaklar oynatılamadı.");
      return;
    }
    // Gerçek bölüm bitti: sıradaki bölüm varsa ve otomatik geçiş açıksa teklif edilir.
    if (nextEpisode && prefs.autoplayNextEpisode) {
      setUpNextLeft(AUTOPLAY_COUNTDOWN_SEC);
      setUpNext(true);
    }
  }, [advanceSource, markSourceBad, nextEpisode, persist, prefs.autoplayNextEpisode, sourceIndex]);

  const handleVolumeChange = useCallback((event: React.SyntheticEvent<HTMLVideoElement>) => {
    setVolume(event.currentTarget.volume);
    setMuted(event.currentTarget.muted);
  }, []);

  /** "Oynatmak için dokun" katmanı: sesli oynatmayı kullanıcı hareketiyle başlatır. */
  const startFromOverlay = useCallback(() => {
    setStarted(true);
    void videoRef.current?.play().catch(() => undefined);
  }, []);

  /** Sıradaki bölüm katmanı: geri sayımı beklemeden geç. */
  const goNext = useCallback(() => {
    if (!nextEpisode) return;
    navigatingRef.current = true;
    router.push(nextEpisode.href);
  }, [nextEpisode, router]);

  const cancelUpNext = useCallback(() => setUpNext(false), []);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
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
    },
    [changeVolume, prefs.seekStep, showControls, skipBy, toggleFullscreen, toggleMute, togglePlay],
  );

  /* ----------------------------------------------------------------- görünüm */

  const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min((buffered / duration) * 100, 100) : 0;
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

  return {
    /* öğeler */
    shellRef,
    videoRef,
    attachVideo,
    /* durum */
    prefs,
    phase,
    message,
    sources,
    subtitles,
    sourceIndex,
    provider,
    foreign,
    started,
    playing,
    waiting,
    currentTime,
    duration,
    volume,
    muted,
    levels,
    levelIndex,
    activeSubtitle,
    menu,
    setMenu,
    isFullscreen,
    upNext,
    upNextLeft,
    intro,
    outro,
    introSong,
    outroSong,
    embeddedSubs,
    holdRate,
    seekFlash,
    /* türetilmiş */
    controlled,
    progress,
    bufferedPercent,
    activeQuality,
    activeSource,
    healthySources,
    subtitleOptions,
    subtitleLabel,
    /* yüzey girdisi */
    handleKeyDown,
    handleHover,
    handlePointerDown,
    handlePointerUp,
    endHold,
    showControls,
    keepControls,
    releaseControls,
    handleLoadedMetadata,
    handleTimeUpdate,
    handlePlay,
    handlePause,
    handleWaiting,
    handlePlaying,
    handleSeeking,
    handleSeeked,
    handleEnded,
    handleVolumeChange,
    handleTrackLoad: applySubtitleSelection,
    /* eylemler */
    togglePlay,
    seekTo,
    skipBy,
    toggleMute,
    changeVolume,
    togglePip,
    toggleFullscreen,
    selectLevel,
    selectSubtitle,
    selectSource,
    updatePrefs,
    retry,
    startFromOverlay,
    goNext,
    cancelUpNext,
  };
}

export type PlayerEngine = ReturnType<typeof usePlayerEngine>;
