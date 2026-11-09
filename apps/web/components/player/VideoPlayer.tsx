"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type HlsType from "hls.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, SkipForward, Subtitles, Volume2, VolumeX } from "lucide-react";
import { createHtml5Adapter } from "@/lib/player/html5-adapter";
import type { PlayerAdapter, SkipMarkers, SubtitleTrack } from "@/lib/player/types";

interface VideoPlayerProps {
  animeId: number;
  episodeNumber: number;
  source: { kind: "file" | "hls"; url: string };
  subtitles: SubtitleTrack[];
  skip?: SkipMarkers;
  /** Oturum açık değilse ilerleme sunucuya kaydedilmez (yalnızca bu cihazda hatırlanmaz; giriş yapınca kaydolur). */
  signedIn: boolean;
  initialPositionSec: number;
  autoSkipIntro: boolean;
  autoplayNext: boolean;
  nextHref: string | null;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
const SAVE_INTERVAL_MS = 15_000;
const NEXT_COUNTDOWN_SEC = 5;

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const hours = Math.floor(minutes / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes % 60)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const buttonClass =
  "flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

/**
 * Kendi oynatıcımız: HTML5 `<video>` + `PlayerAdapter`. Kaynak-bağımsızdır (dosya ya da HLS); hangi kaynağın
 * gösterileceğine sunucu (`resolveEpisode`) karar verir. HLS, tarayıcı yerel olarak destekliyorsa yerel oynar
 * (Safari/iOS/Android); diğer tarayıcılarda hls.js yüklenir; hiçbiri yoksa açık bir mesaj gösterilir.
 */
export function VideoPlayer({
  animeId,
  episodeNumber,
  source,
  subtitles,
  skip,
  signedIn,
  initialPositionSec,
  autoSkipIntro,
  autoplayNext,
  nextHref,
}: VideoPlayerProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const adapterRef = useRef<PlayerAdapter | null>(null);
  const lastSavedRef = useRef(0);
  const autoSkippedRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(subtitles.length > 0);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [failed, setFailed] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const saveProgress = useCallback(() => {
    const video = videoRef.current;
    if (!signedIn || !video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const positionSec = Math.min(Math.floor(video.currentTime), Math.floor(video.duration));
    if (positionSec < 1) return;
    void fetch("/api/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ animeId, episode: episodeNumber, positionSec, durationSec: Math.floor(video.duration) }),
    }).catch(() => undefined);
    lastSavedRef.current = Date.now();
  }, [animeId, episodeNumber, signedIn]);

  /* Kaynağı bağla + adaptörü kur. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const adapter = createHtml5Adapter(video);
    adapterRef.current = adapter;

    // HLS: Safari/iOS/Android yerel oynatır; diğer tarayıcılarda hls.js (MSE) yalnızca gerektiğinde yüklenir.
    let cancelled = false;
    let hls: HlsType | null = null;
    const nativeHls = source.kind === "hls" && video.canPlayType("application/vnd.apple.mpegurl") !== "";
    if (source.kind === "hls" && !nativeHls) {
      void (async () => {
        try {
          const { default: Hls } = await import("hls.js");
          if (cancelled) return;
          if (!Hls.isSupported()) {
            setUnsupported(true);
            return;
          }
          hls = new Hls({ enableWorker: true });
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) setFailed(true);
          });
          hls.loadSource(source.url);
          hls.attachMedia(video);
        } catch {
          if (!cancelled) setFailed(true);
        }
      })();
    } else {
      video.src = source.url;
    }
    const offs = [
      adapter.on("play", () => setPlaying(true)),
      adapter.on("pause", () => {
        setPlaying(false);
        saveProgress();
      }),
      adapter.on("timeupdate", () => {
        setTime(video.currentTime);
        if (Date.now() - lastSavedRef.current > SAVE_INTERVAL_MS && !video.paused) saveProgress();
      }),
      adapter.on("ended", () => {
        setPlaying(false);
        saveProgress();
        if (autoplayNext && nextHref) setCountdown(NEXT_COUNTDOWN_SEC);
      }),
    ];
    return () => {
      cancelled = true;
      saveProgress();
      offs.forEach((off) => off());
      hls?.destroy();
      adapter.destroy();
      adapterRef.current = null;
    };
  }, [source.kind, source.url, saveProgress, autoplayNext, nextHref]);

  /* Sekme gizlenirken de kaydet (mobilde uygulama değiştirme). */
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") saveProgress();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [saveProgress]);

  /* Sonraki bölüme geri sayım. */
  useEffect(() => {
    if (countdown === null || !nextHref) return;
    if (countdown <= 0) {
      router.push(nextHref);
      return;
    }
    const timer = setTimeout(() => setCountdown((value) => (value === null ? null : value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown, nextHref, router]);

  /* Tam ekran durumu. */
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /* Altyazı görünürlüğü. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      if (track) track.mode = captionsOn ? "showing" : "hidden";
    }
  }, [captionsOn, subtitles]);

  /* Kontroller: oynarken birkaç saniye sonra gizlenir. */
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControlsVisible(false);
    }, 3000);
  }, []);
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  const inIntro = skip !== undefined && time >= skip.introStartSec && time < skip.introEndSec;

  useEffect(() => {
    if (autoSkipIntro && inIntro && !autoSkippedRef.current && skip) {
      autoSkippedRef.current = true;
      adapterRef.current?.seek(skip.introEndSec);
    }
  }, [autoSkipIntro, inIntro, skip]);

  function togglePlay() {
    const adapter = adapterRef.current;
    if (!adapter) return;
    setCountdown(null);
    if (videoRef.current?.paused) void adapter.play().catch(() => setFailed(true));
    else adapter.pause();
  }

  function seekBy(delta: number) {
    const adapter = adapterRef.current;
    if (!adapter) return;
    adapter.seek(Math.min(Math.max(0, adapter.getTime() + delta), adapter.getDuration() || Infinity));
    revealControls();
  }

  function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void container.requestFullscreen?.().catch(() => undefined);
  }

  function cycleSpeed() {
    const next = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(next);
    if (videoRef.current) videoRef.current.playbackRate = SPEEDS[next] ?? 1;
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.target instanceof HTMLInputElement) return;
    switch (event.key) {
      case " ":
      case "k":
        event.preventDefault();
        togglePlay();
        break;
      case "ArrowLeft":
        event.preventDefault();
        seekBy(-5);
        break;
      case "ArrowRight":
        event.preventDefault();
        seekBy(5);
        break;
      case "j":
        seekBy(-10);
        break;
      case "l":
        seekBy(10);
        break;
      case "f":
        toggleFullscreen();
        break;
      case "m":
        setMuted((value) => !value);
        break;
      default:
    }
  }

  if (unsupported) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-card bg-surface-2 p-6 text-center">
        <p className="font-semibold">Bu tarayıcı bu videoyu oynatamıyor</p>
        <p className="text-sm text-muted">Bu tarayıcı akış (HLS) biçimini desteklemiyor. Güncel bir tarayıcıyla dene.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Video oynatıcı"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerMove={revealControls}
      className="group relative aspect-video w-full overflow-hidden bg-black text-white outline-none sm:rounded-card"
    >
      <video
        ref={videoRef}
        className="size-full"
        playsInline
        preload="metadata"
        muted={muted}
        onClick={() => {
          togglePlay();
          revealControls();
        }}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          setDuration(video.duration);
          if (initialPositionSec > 5 && initialPositionSec < video.duration - 20) video.currentTime = initialPositionSec;
        }}
        onError={() => setFailed(true)}
      >
        {subtitles.map((track, index) => (
          <track key={track.url} kind="subtitles" src={track.url} srcLang={track.language} label={track.label} default={index === 0} />
        ))}
      </video>

      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 p-6 text-center">
          <p className="font-semibold">Video yüklenemedi</p>
          <p className="text-sm text-white/70">Bağlantını kontrol edip sayfayı yenile. Sorun sürerse bize bildir.</p>
        </div>
      ) : null}

      {!playing && !failed && countdown === null ? (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Oynat"
          className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60"
        >
          <Play className="size-8" aria-hidden="true" fill="currentColor" />
        </button>
      ) : null}

      {inIntro && skip && !autoSkipIntro ? (
        <button
          type="button"
          onClick={() => adapterRef.current?.seek(skip.introEndSec)}
          className="absolute bottom-20 right-3 flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black"
        >
          <SkipForward className="size-4" aria-hidden="true" /> İntroyu atla
        </button>
      ) : null}

      {countdown !== null && nextHref ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/75 p-6 text-center">
          <p className="font-semibold">Sonraki bölüm {Math.max(countdown, 0)} sn içinde başlıyor</p>
          <div className="flex gap-2">
            <Link href={nextHref} className="flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-black">
              Şimdi oynat
            </Link>
            <button type="button" onClick={() => setCountdown(null)} className="h-11 rounded-full bg-white/20 px-5 text-sm font-semibold">
              İptal
            </button>
          </div>
        </div>
      ) : null}

      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/80 to-transparent px-2 pb-2 pt-8 transition-opacity ${
          controlsVisible || !playing ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={1}
          value={Math.min(time, duration || 0)}
          onChange={(event) => adapterRef.current?.seek(Number(event.target.value))}
          aria-label="Video konumu"
          aria-valuetext={`${formatTime(time)} / ${formatTime(duration)}`}
          className="h-6 w-full cursor-pointer accent-white"
        />
        <div className="flex items-center gap-1">
          <button type="button" onClick={togglePlay} aria-label={playing ? "Duraklat" : "Oynat"} className={buttonClass}>
            {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => seekBy(-10)} aria-label="10 saniye geri" className={buttonClass}>
            <RotateCcw className="size-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => seekBy(10)} aria-label="10 saniye ileri" className={buttonClass}>
            <RotateCw className="size-5" aria-hidden="true" />
          </button>
          <span className="px-1 text-xs tabular-nums">
            {formatTime(time)} / {formatTime(duration)}
          </span>
          <span className="flex-1" />
          <button type="button" onClick={cycleSpeed} aria-label={`Oynatma hızı ${SPEEDS[speedIndex]}x`} className={`${buttonClass} w-14 text-xs font-semibold`}>
            {SPEEDS[speedIndex]}x
          </button>
          {subtitles.length > 0 ? (
            <button
              type="button"
              onClick={() => setCaptionsOn((value) => !value)}
              aria-label={captionsOn ? "Altyazıyı kapat" : "Altyazıyı aç"}
              aria-pressed={captionsOn}
              className={`${buttonClass} ${captionsOn ? "bg-white/20" : ""}`}
            >
              <Subtitles className="size-5" aria-hidden="true" />
            </button>
          ) : null}
          <button type="button" onClick={() => setMuted((value) => !value)} aria-label={muted ? "Sesi aç" : "Sesi kapat"} className={buttonClass}>
            {muted ? <VolumeX className="size-5" aria-hidden="true" /> : <Volume2 className="size-5" aria-hidden="true" />}
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Tam ekrandan çık" : "Tam ekran"} className={buttonClass}>
            {fullscreen ? <Minimize className="size-5" aria-hidden="true" /> : <Maximize className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
