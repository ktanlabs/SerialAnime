"use client";

import {
  FastForward,
  Play,
  RotateCcw,
  RotateCw,
  TriangleAlert,
  VolumeX,
} from "lucide-react";
import { LOADING_COPY } from "@/lib/player/sources";
import { getActiveSegment, getActiveVerifiedSong } from "@/lib/player/segments";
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
 * Oynatıcının görünen yüzeyi: video öğesi, altyazı izleri ve sade üst katmanlar.
 *
 * - Intro/Outro atlama butonu: sayaç veya ilerleme çizgisi yoktur; bitişe yaklaştıkça
 *   arka planı kademeli olarak kararır ve süre dolduğunda otomatik kaybolur.
 * - Doğrulanmış müzik bilgisi: yalnızca doğrulanmış API sonucu varsa sade metin olarak
 *   gösterilir. Sonuç yoksa hiçbir kart/hata/arama butonu çizilmez.
 */
export function PlayerSurface({
  engine,
  title,
  episodeNumber,
  posterUrl,
  nextEpisode,
}: PlayerSurfaceProps) {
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
    controlled,
    holdRate,
    seekFlash,
    menu,
    muted,
    upNext,
    upNextLeft,
    intro,
    outro,
    introSong,
    outroSong,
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

  const activeSegment =
    phase === "ready" && started
      ? getActiveSegment(intro, outro, currentTime)
      : null;

  const activeSong = activeSegment
    ? getActiveVerifiedSong(activeSegment.kind, introSong, outroSong)
    : null;

  // Kararma ilerledikçe arka plan koyu şeffaftan mat siyaha yumuşakça kararır; beyaz metin kontrastı sabit kalır.
  const darkness = activeSegment?.fadeDarkness ?? 0;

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

      {/* Basılı tutma: geçici 2× hız göstergesi */}
      {holdRate ? (
        <div className="pointer-events-none absolute left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-black/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
          <FastForward className="size-3.5 text-white" aria-hidden="true" />
          <span className="tabular-nums">{Math.max(2, prefs.rate)}×</span>
        </div>
      ) : null}

      {/* Çift dokunuş sarma geri bildirimi */}
      {seekFlash ? (
        <div
          key={seekFlash.id}
          className={cn(
            "player-seek-flash pointer-events-none absolute inset-y-0 z-20 grid w-1/2 place-items-center",
            seekFlash.dir === -1
              ? "left-0 bg-gradient-to-r from-black/50 to-transparent"
              : "right-0 bg-gradient-to-l from-black/50 to-transparent",
          )}
        >
          <span className="player-seek-badge flex flex-col items-center gap-1 text-white">
            {seekFlash.dir === -1 ? (
              <RotateCcw className="size-8 drop-shadow" aria-hidden="true" />
            ) : (
              <RotateCw className="size-8 drop-shadow" aria-hidden="true" />
            )}
            <span className="text-xs font-semibold tabular-nums drop-shadow">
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
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/75 px-6 text-center text-white"
        >
          <span
            aria-hidden="true"
            className="size-9 animate-spin rounded-full border-2 border-white/20 border-t-white"
          />
          <p className="text-sm font-medium text-white/85">{message ?? LOADING_COPY}</p>
        </div>
      ) : null}

      {/* Hata */}
      {phase === "error" ? (
        <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/90 px-6 text-center text-white">
          <TriangleAlert className="size-7 text-white/80" aria-hidden="true" />
          <p className="max-w-xs text-sm leading-relaxed text-white/90">
            {message ?? "Video oynatılamadı."}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-black transition-opacity hover:opacity-90 active:opacity-80 sm:min-h-10"
          >
            <RotateCw className="size-4" aria-hidden="true" />
            Tekrar dene
          </button>
        </div>
      ) : null}

      {/* İlk başlatma katmanı */}
      {phase === "ready" && !started ? (
        <button
          type="button"
          onClick={startFromOverlay}
          aria-label="Oynat"
          className="absolute inset-0 z-20 grid place-items-center bg-black/30 transition-colors hover:bg-black/20"
        >
          <span className="grid size-16 place-items-center rounded-full bg-white/92 text-black shadow-[0_8px_32px_rgba(0,0,0,0.45)] transition-transform duration-150 hover:scale-105 active:scale-95">
            <Play className="size-7 translate-x-0.5 fill-current" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Tamponlanıyor */}
      {phase === "ready" && started && waiting ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          <span
            aria-hidden="true"
            className="size-9 animate-spin rounded-full border-2 border-white/25 border-t-white"
          />
        </div>
      ) : null}

      {/* Doğrulanmış intro/outro müziği bilgisi — sonuç yoksa hiçbir şey çizilmez */}
      {activeSong && menu === null && !upNext ? (
        <div
          data-testid="verified-music-info"
          className={cn(
            "pointer-events-none absolute left-[max(0.875rem,env(safe-area-inset-left,0px))] z-20 max-w-[min(22rem,calc(100%-5rem))] transition-opacity duration-300 sm:left-6",
            controlled ? "top-[max(0.75rem,env(safe-area-inset-top,0px))] sm:top-14" : "top-[max(0.75rem,env(safe-area-inset-top,0px))] sm:top-5",
          )}
        >
          <div className="rounded bg-black/55 px-2.5 py-1.5 backdrop-blur-sm">
            <p className="truncate text-xs font-semibold leading-snug text-white sm:text-[13px]">
              {activeSong.title}
            </p>
            {activeSong.artist || activeSong.album ? (
              <p className="truncate text-[11px] leading-snug text-white/75">
                {[activeSong.artist, activeSong.album].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Intro / Outro atlama butonu — sayaç ve ilerleme çizgisi yok, bitişe yaklaştıkça kararır */}
      {activeSegment && menu === null && !upNext ? (
        <button
          type="button"
          data-testid="skip-segment-button"
          data-segment-kind={activeSegment.kind}
          data-fade-darkness={darkness.toFixed(3)}
          onClick={() => seekTo(activeSegment.end)}
          style={{
            backgroundColor: "rgba(96, 96, 108, 0.56)",
            borderColor: `rgba(255, 255, 255, ${(0.42 - darkness * 0.22).toFixed(3)})`,
            transform: controlled ? "translateY(0)" : "translateY(2.75rem)",
          }}
          className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] right-[max(0.75rem,env(safe-area-inset-right,0px))] z-30 inline-flex min-h-11 items-center justify-center overflow-hidden rounded-md border px-4 text-[13px] font-semibold tracking-tight text-white shadow-[0_6px_22px_rgba(0,0,0,0.45)] backdrop-blur-md transition-[border-color,transform] duration-200 hover:border-white/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98] sm:bottom-[5.25rem] sm:right-6 sm:min-h-10 sm:px-5 sm:text-sm"
        >
          <span
            aria-hidden="true"
            data-testid="skip-segment-scrim"
            className="pointer-events-none absolute inset-0 bg-[#050507] transition-opacity duration-300 ease-out"
            style={{ opacity: Number((darkness * 0.92).toFixed(3)) }}
          />
          <span className="relative z-10 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
            {activeSegment.label}
          </span>
        </button>
      ) : null}

      {/* Duraklatıldığında ortada tek sade oynat düğmesi */}
      {phase === "ready" && started && !playing && !waiting && menu === null && !upNext ? (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Oynat"
          className="absolute inset-0 z-20 grid place-items-center bg-black/15"
        >
          <span className="grid size-16 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform duration-150 hover:scale-105 active:scale-95">
            <Play className="size-8 translate-x-0.5 fill-current" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Sessiz otomatik oynatma uyarısı */}
      {phase === "ready" && started && muted ? (
        <button
          type="button"
          onClick={toggleMute}
          className="absolute right-[max(0.75rem,env(safe-area-inset-right,0px))] top-[max(0.75rem,env(safe-area-inset-top,0px))] z-30 inline-flex min-h-10 items-center gap-1.5 rounded-md bg-black/70 px-3 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/85"
        >
          <VolumeX className="size-3.5" aria-hidden="true" />
          Sesi aç
        </button>
      ) : null}

      {/* Bölüm sonu sonraki bölüm teklifi */}
      {phase === "ready" && upNext && nextEpisode ? (
        <div className="absolute inset-0 z-[35] flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center text-white backdrop-blur-sm">
          <p className="text-xs font-medium text-white/60">Sonraki Bölüm</p>
          <p className="max-w-sm text-lg font-semibold leading-snug sm:text-xl">
            {title} · {nextEpisode.number}. Bölüm
          </p>
          <p className="text-sm tabular-nums text-white/75" aria-live="polite">
            {upNextLeft > 0 ? `${upNextLeft} saniye içinde başlıyor` : "Başlıyor"}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-semibold text-black transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:min-h-10"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Şimdi Başlat
            </button>
            <button
              type="button"
              onClick={cancelUpNext}
              className="inline-flex min-h-11 items-center rounded-md bg-white/15 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:min-h-10"
            >
              İptal
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
