"use client";

import {
  FastForward,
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
 * Oynatıcının görünen yüzeyi: video öğesi, altyazı izleri ve tüm üst katmanlar
 * (yükleme, hata, başlatma, merkez düğmeleri, bölüm sonu teklifi). Tüm durum ve davranış
 * `usePlayerEngine`ten gelir; burası yalnızca çizer.
 */
export function PlayerSurface({ engine, title, episodeNumber, posterUrl, nextEpisode }: PlayerSurfaceProps) {
  const {
    prefs,
    phase,
    message,
    subtitles,
    attachVideo,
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
    handleTrackLoad,
    togglePlay,
    seekTo,
    toggleMute,
    retry,
    startFromOverlay,
    goNext,
    cancelUpNext,
  } = engine;

  // İntro düğmeleri 5 saniye görünür; süre ve dolum CSS animasyonuyla yönetilir.
  const introActive = Boolean(
    phase === "ready" &&
      started &&
      intro &&
      currentTime >= intro.start &&
      currentTime < intro.end - 2,
  );

  return (
    <>
      <video
        ref={attachVideo}
        poster={posterUrl ?? undefined}
        playsInline
        preload="metadata"
        className="size-full bg-black object-contain"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPlay={handlePlay}
        onPause={handlePause}
        onWaiting={handleWaiting}
        onPlaying={handlePlaying}
        onSeeking={handleSeeking}
        onSeeked={handleSeeked}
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

      {/* Basılı tutma: geçici hız göstergesi */}
      {holdRate ? (
        <div className="pointer-events-none absolute left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,.45)] backdrop-blur-md">
          <span className="grid size-5 place-items-center rounded-full bg-primary/25 text-primary">
            <FastForward className="size-3" aria-hidden="true" />
          </span>
          <span className="tabular-nums">{Math.max(2, prefs.rate)}× hız</span>
        </div>
      ) : null}

      {/* Çift dokunuş / klavye sarma geri bildirimi */}
      {seekFlash ? (
        <div
          key={seekFlash.id}
          className={cn(
            "player-seek-flash pointer-events-none absolute inset-y-0 z-20 grid w-1/2 place-items-center",
            seekFlash.dir === -1
              ? "left-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent"
              : "right-0 bg-gradient-to-l from-black/55 via-black/20 to-transparent",
          )}
        >
          <span className="player-seek-badge flex flex-col items-center gap-1.5 text-white">
            <span className="relative grid size-16 place-items-center rounded-full border border-white/20 bg-black/45 shadow-[0_12px_40px_rgba(0,0,0,.5)] backdrop-blur-md">
              <span className="absolute inset-0 rounded-full border-2 border-primary/50 [animation:player-seek-ring_650ms_cubic-bezier(.22,1,.36,1)_forwards]" />
              {seekFlash.dir === -1 ? (
                <RotateCcw className="size-7" aria-hidden="true" />
              ) : (
                <RotateCw className="size-7" aria-hidden="true" />
              )}
            </span>
            <span className="rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold tabular-nums backdrop-blur-md">
              {seekFlash.dir === -1 ? "−" : "+"}
              {prefs.seekStep} sn
            </span>
          </span>
        </div>
      ) : null}

      {/* Yükleniyor */}
      {phase === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-20 grid place-items-center bg-black/70 px-6 text-center backdrop-blur-[2px]"
        >
          <div className="flex max-w-full flex-col items-center gap-3.5 rounded-2xl border border-white/10 bg-black/45 px-6 py-5 text-white shadow-[0_20px_60px_rgba(0,0,0,.5)] backdrop-blur-xl">
            <span
              aria-hidden="true"
              className="size-9 animate-spin rounded-full border-2 border-white/15 border-t-primary"
            />
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm font-semibold tracking-tight">{message ?? LOADING_COPY}</p>
              <span className="player-loading-bar" aria-hidden="true" />
            </div>
            <p className="max-w-[22rem] truncate text-xs text-white/55">
              {title} · {episodeNumber}. bölüm
            </p>
          </div>
        </div>
      ) : null}

      {/* Hata: tam ekranda da pencere içinde de tıklanabilir katman */}
      {phase === "error" ? (
        <div className="pointer-events-auto absolute inset-0 z-40 grid place-items-center bg-black/80 px-6 text-center backdrop-blur-sm">
          <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#111117]/90 px-6 py-5 text-white shadow-[0_24px_70px_rgba(0,0,0,.6)] backdrop-blur-xl">
            <span className="grid size-11 place-items-center rounded-full bg-destructive/15 text-destructive-foreground ring-1 ring-destructive/25">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold leading-relaxed">{message ?? "Video oynatılamadı."}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-1 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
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
          className="absolute inset-0 z-20 grid place-items-center bg-black/25"
          aria-label="Oynat"
        >
          <span className="grid size-16 place-items-center rounded-full border border-white/20 bg-white/90 text-black shadow-[0_12px_40px_rgba(0,0,0,.45)] backdrop-blur-sm transition-transform active:scale-95">
            <Play className="size-7 translate-x-0.5 fill-current" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Tamponlanıyor / sarma bekleniyor */}
      {phase === "ready" && started && waiting ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          <span className="grid size-12 place-items-center rounded-full border border-white/15 bg-black/45 backdrop-blur-md">
            <span
              aria-hidden="true"
              className="size-6 animate-spin rounded-full border-2 border-white/20 border-t-white"
            />
          </span>
        </div>
      ) : null}

      {/* Merkez düğmesi — yalnızca oynat/durdur. */}
      {phase === "ready" && started && controlled && playing && !waiting ? (
        <button
          type="button"
          onClick={() => {
            togglePlay();
            showControls();
          }}
          aria-label="Duraklat"
          className="pointer-events-auto absolute left-1/2 top-1/2 z-10 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/25 text-white backdrop-blur-sm outline-none transition-transform active:scale-90 focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Pause className="size-7 fill-current drop-shadow-[0_1px_4px_rgba(0,0,0,.6)]" aria-hidden="true" />
        </button>
      ) : null}

      {/* İntro aralığında sol altta çıkan atla / şarkı düğmeleri (5 sn) */}
      {phase === "ready" &&
      started &&
      intro &&
      introActive &&
      menu === null ? (
        <div className="player-intro-actions absolute bottom-[calc(env(safe-area-inset-bottom,0px)+6.35rem)] left-2.5 z-30 flex max-w-[calc(100%-1.25rem)] flex-wrap items-center gap-1.5 sm:bottom-[6.6rem] sm:left-4 sm:gap-2">
          <button
            type="button"
            onClick={() => seekTo(intro.end)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/95 px-3.5 py-2 text-[0.74rem] font-bold text-black shadow-[0_12px_34px_rgba(0,0,0,.45)] transition-transform duration-150 hover:scale-[1.03] active:scale-95 sm:gap-2 sm:text-sm"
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
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-black/60 px-3.5 py-2 text-[0.74rem] font-semibold text-white shadow-[0_12px_34px_rgba(0,0,0,.4)] backdrop-blur-md transition-colors hover:bg-black/80 sm:gap-2 sm:text-sm"
          >
            <Music2 className="size-4 text-primary" aria-hidden="true" />
            {song ? "İntro şarkısı" : "Şarkıyı ara"}
          </a>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-0.5 right-0.5 h-0.5 overflow-hidden rounded-full bg-white/15"
          >
            <span className="player-intro-progress block h-full rounded-full bg-primary" />
          </span>
        </div>
      ) : null}

      {/* Duraklatıldığında ortada büyük oynat düğmesi */}
      {phase === "ready" && started && !playing && !waiting && menu === null && !upNext ? (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Oynat"
          className="absolute inset-0 z-20 grid place-items-center"
        >
          <span className="grid size-16 place-items-center rounded-full border border-white/20 bg-black/35 text-white shadow-[0_12px_40px_rgba(0,0,0,.45)] backdrop-blur-md transition-transform active:scale-95">
            <Play className="size-8 translate-x-0.5 fill-current drop-shadow-[0_1px_6px_rgba(0,0,0,.7)]" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Tarayıcı sesli otomatik oynatmayı engellediğinde video sessiz başlar; fark edilsin. */}
      {phase === "ready" && started && muted ? (
        <button
          type="button"
          onClick={toggleMute}
          className="absolute right-2.5 top-12 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/80"
        >
          <VolumeX className="size-3.5" aria-hidden="true" />
          Sesi aç
        </button>
      ) : null}

      {/* Bölüm bitti: sıradaki bölüm geri sayımı */}
      {phase === "ready" && upNext && nextEpisode ? (
        <div className="absolute inset-0 z-[35] flex flex-col items-center justify-center gap-2.5 bg-black/85 px-5 text-center text-white backdrop-blur-md">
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
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Şimdi başlat
            </button>
            <button
              type="button"
              onClick={cancelUpNext}
              className="inline-flex min-h-10 items-center rounded-full border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              İptal
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
