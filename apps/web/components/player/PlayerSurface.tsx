"use client";

import {
  FastForward,
  Loader2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  TriangleAlert,
  VolumeX,
} from "lucide-react";
import { LOADING_COPY, spotifySearchUrl } from "@/lib/player/sources";
import { SubtitleOverlay } from "@/components/player/SubtitleOverlay";
import type { PlayerEngine } from "@/components/player/usePlayerEngine";
import { cn } from "@/lib/core/cn";

interface PlayerSurfaceProps {
  engine: PlayerEngine;
  title: string;
  episodeNumber: number;
  posterUrl: string | null;
  nextEpisode: { number: number; href: string } | null;
}

/**
 * Oynatıcının görünen yüzeyi: video öğesi, tuval, altyazı katmanı ve tüm üst katmanlar
 * (yükleme, hata, başlatma, merkez düğmeleri, bölüm sonu teklifi). Tüm durum ve davranış
 * `usePlayerEngine`ten gelir; burası yalnızca çizer.
 */
export function PlayerSurface({ engine, title, episodeNumber, posterUrl, nextEpisode }: PlayerSurfaceProps) {
  const {
    prefs,
    phase,
    message,
    subtitles,
    videoRef,
    canvasRef,
    started,
    playing,
    waiting,
    currentTime,
    holdRate,
    seekFlash,
    menu,
    muted,
    controlled,
    showControls,
    upNext,
    upNextLeft,
    intro,
    song,
    activeSubtitle,
    handleLoadedMetadata,
    handleTimeUpdate,
    handlePlay,
    handlePause,
    handleWaiting,
    handlePlaying,
    handleEnded,
    handleVolumeChange,
    handleTrackLoad,
    togglePlay,
    seekTo,
    skipBy,
    toggleMute,
    retry,
    startFromOverlay,
    goNext,
    cancelUpNext,
  } = engine;

  return (
    <>
      <video
        ref={videoRef}
        poster={posterUrl ?? undefined}
        playsInline
        preload="metadata"
        className={cn("size-full bg-black object-contain", prefs.upscale !== "off" && "opacity-0")}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onProgress={handleTimeUpdate}
        onPlay={handlePlay}
        onPause={handlePause}
        onWaiting={handleWaiting}
        onPlaying={handlePlaying}
        onEnded={handleEnded}
        onVolumeChange={handleVolumeChange}
      >
        {subtitles.map((subtitle) => (
          <track
            key={subtitle.url}
            kind="subtitles"
            src={subtitle.url}
            srcLang={subtitle.lang}
            label={subtitle.label}
            onLoad={handleTrackLoad}
          />
        ))}
      </video>

      {/* Cihaz içi WebGL görüntü motoru: kareler keskinleştirilerek ve harmanlanarak bu tuvale çizilir. */}
      {prefs.upscale !== "off" ? (
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] size-full" />
      ) : null}

      {/* Tuval videoyu kapladığı için tarayıcının altyazı katmanı görünmez: altyazıyı sayfaya bas. */}
      {prefs.upscale !== "off" ? (
        <SubtitleOverlay
          url={
            activeSubtitle >= 0 && activeSubtitle < subtitles.length
              ? (subtitles[activeSubtitle]?.url ?? null)
              : null
          }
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
              onClick={retry}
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
          onClick={startFromOverlay}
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

      {/* Duraklatıldığında ortada büyük oynat düğmesi (bölüm bitti katmanı açıkken gizlenir) */}
      {phase === "ready" && started && !playing && !waiting && menu === null && !upNext ? (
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

      {/*
        Bölüm bitti: sıradaki bölüm geri sayımı. Yalnızca "sonraki bölüme geç" tercihi açıkken
        çıkar; kapalıyken bölüm sonunda hiçbir şey dayatılmaz, gezinme sayfadaki bağlantılarda kalır.
      */}
      {phase === "ready" && upNext && nextEpisode ? (
        <div className="absolute inset-0 z-[35] flex flex-col items-center justify-center gap-2.5 bg-black/85 px-5 text-center text-white backdrop-blur-sm">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-white/55">Sonraki bölüm</p>
          <p className="max-w-[22rem] text-lg font-semibold sm:text-xl">
            {title} · {nextEpisode.number}. bölüm
          </p>
          <p className="text-sm text-white/70" aria-live="polite">
            {upNextLeft > 0 ? `${upNextLeft} saniye içinde başlıyor…` : "Başlıyor…"}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Şimdi başlat
            </button>
            <button
              type="button"
              onClick={cancelUpNext}
              className="inline-flex min-h-10 items-center rounded-lg bg-white/12 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              İptal
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
