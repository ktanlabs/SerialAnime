"use client";

import Link from "next/link";
import {
  Captions,
  Gauge,
  Maximize,
  Minimize,
  MonitorPlay,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { UPSCALE_PROFILE_LABELS } from "@serialanime/shared";
import { formatTime } from "@/lib/player/sources";
import type { PlayerPrefs } from "@/lib/player/prefs";
import { cn } from "@/lib/core/cn";
import type { PlayerMenuKind } from "@/components/player/PlayerMenus";

/** Kontrol düğmeleri: mobilde 32px, masaüstünde 36px dokunma alanı. */
const BTN =
  "grid size-8 shrink-0 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:bg-white/25 sm:size-9";

interface PlayerControlsProps {
  /** Oynatılan bölümün kimliği (üst şeritte durur). */
  title: string;
  episodeNumber: number;
  /** Önceki bölüm; ilk bölümde null. */
  prevEpisode: { number: number; href: string } | null;
  /** Sonraki bölüm; son bölümde null. */
  nextEpisode: { number: number; href: string } | null;
  controlled: boolean;
  progress: number;
  bufferedPercent: number;
  currentTime: number;
  duration: number;
  playing: boolean;
  muted: boolean;
  volume: number;
  provider: string | null;
  prefs: PlayerPrefs;
  subtitleLabel: string;
  subtitleOn: boolean;
  activeSource: { server: string | null; quality: string | null } | null;
  activeQuality: string;
  isFullscreen: boolean;
  menu: PlayerMenuKind | null;
  onTogglePlay: () => void;
  onSkip: (delta: number) => void;
  onSeek: (value: number) => void;
  onToggleMute: () => void;
  onVolume: (value: number) => void;
  onUpdatePrefs: (patch: Partial<PlayerPrefs>) => void;
  onToggleMenu: (kind: PlayerMenuKind) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  /** Kontrol çubuğu üzerindeyken gizlenme durur. */
  onControlsEnter: () => void;
  /** Çubuktan çıkınca gizlenme sayacı yeniden başlar. */
  onControlsLeave: () => void;
}

/**
 * Oynatıcının alt kontrol çubuğu: ilerleme, oynat/duraklat, sarma, ses, altyazı,
 * kalite, kaynak, küçük pencere ve tam ekran.
 *
 * Durum tutmaz; tüm değerler ve eylemler `AnimePlayer`dan gelir.
 */
export function PlayerControls({
  title,
  episodeNumber,
  prevEpisode,
  nextEpisode,
  controlled,
  progress,
  bufferedPercent,
  currentTime,
  duration,
  playing,
  muted,
  volume,
  provider,
  prefs,
  subtitleLabel,
  subtitleOn,
  activeSource,
  activeQuality,
  isFullscreen,
  menu,
  onTogglePlay,
  onSkip,
  onSeek,
  onToggleMute,
  onVolume,
  onUpdatePrefs,
  onToggleMenu,
  onTogglePip,
  onToggleFullscreen,
  onControlsEnter,
  onControlsLeave,
}: PlayerControlsProps) {
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      {/*
        Üst şerit: oynatılan bölümün kimliği. Kontrollerle birlikte gelir ve gider; böylece
        video hiçbir zaman kalıcı yazıyla kaplanmaz.
      */}
      <div
        className={`absolute inset-x-0 top-0 z-30 hidden bg-gradient-to-b from-black/85 via-black/45 to-transparent px-3 pb-10 pt-[max(0.7rem,env(safe-area-inset-top))] transition-opacity duration-200 sm:block sm:px-4 ${
          controlled ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onPointerEnter={onControlsEnter}
        onPointerLeave={onControlsLeave}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[0.85rem] font-semibold tracking-[-0.01em] text-white sm:text-base">
              {title}
            </p>
            <p className="text-[0.7rem] font-medium text-white/60">{episodeNumber}. bölüm</p>
          </div>
          {nextEpisode ? (
            <span className="hidden shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-white/70 sm:inline">
              Sıradaki: {nextEpisode.number}. bölüm
            </span>
          ) : null}
        </div>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-10 transition-opacity duration-200 sm:px-4 sm:pb-3 sm:pt-12 ${
        controlled ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onPointerEnter={onControlsEnter}
      onPointerLeave={onControlsLeave}
    >
      <div className="group/bar relative mb-1.5 h-1 w-full rounded-full bg-white/20 transition-[height] duration-150 hover:h-1.5 sm:mb-2">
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
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="İlerleme"
          aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
          className="absolute inset-x-0 -top-3.5 z-10 h-8 w-full cursor-pointer touch-none appearance-none bg-transparent opacity-0 sm:-top-2 sm:h-5"
        />
      </div>

      <div className="flex items-center gap-0.5 text-white sm:gap-1">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={playing ? "Duraklat" : "Oynat"}
          className={BTN}
        >
          {playing ? (
            <Pause className="size-5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="size-5 fill-current" aria-hidden="true" />
          )}
        </button>

        {/* Sarma düğmeleri dar ekranda gizli: aynı işi dokunma yüzeyindeki merkez düğmeleri yapar. */}
        <button
          type="button"
          onClick={() => onSkip(-prefs.seekStep)}
          aria-label={`${prefs.seekStep} saniye geri`}
          className={cn(BTN, "hidden sm:grid")}
        >
          <RotateCcw className="size-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onSkip(prefs.seekStep)}
          aria-label={`${prefs.seekStep} saniye ileri`}
          className={cn(BTN, "hidden sm:grid")}
        >
          <RotateCw className="size-4.5" aria-hidden="true" />
        </button>

        <span className="ml-0.5 shrink-0 text-[0.62rem] font-semibold tabular-nums text-white/85 sm:ml-1.5 sm:text-xs">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <span className="ml-1.5 hidden min-w-0 flex-1 truncate text-[0.62rem] font-medium text-white/60 sm:inline sm:text-xs">
          · {title} {episodeNumber}. bölüm
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-0 sm:gap-1">
          {/* Bölüm gezinme: önceki hep görünür, sonraki her genişlikte erişilebilir. */}
          {prevEpisode ? (
            <Link
              href={prevEpisode.href}
              aria-label={`${prevEpisode.number}. bölüme geç`}
              className={cn(BTN, "hidden sm:grid")}
            >
              <SkipBack className="size-4.5" aria-hidden="true" />
            </Link>
          ) : (
            <span className={cn(BTN, "hidden cursor-default opacity-30 sm:grid")} aria-hidden="true">
              <SkipBack className="size-4.5" />
            </span>
          )}

          {nextEpisode ? (
            <Link href={nextEpisode.href} aria-label={`${nextEpisode.number}. bölüme geç`} className={cn(BTN, "hidden sm:grid")}>
              <SkipForward className="size-4.5" aria-hidden="true" />
            </Link>
          ) : null}

          {provider ? (
            <span className="mr-1 hidden rounded-full bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-white/70 sm:inline">
              {provider}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ upscale: prefs.upscale === "off" ? "balanced" : "off" })
            }
            aria-label={`SerialUpscale: ${prefs.upscale === "off" ? "kapalı" : UPSCALE_PROFILE_LABELS[prefs.upscale]}`}
            aria-pressed={prefs.upscale !== "off"}
            className={cn(BTN, "hidden sm:grid", prefs.upscale !== "off" && "text-primary")}
          >
            <Sparkles className="size-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu("subtitles")}
            aria-label={`Altyazı: ${subtitleLabel}`}
            aria-pressed={subtitleOn}
            className={BTN}
          >
            <Captions className="size-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu("settings")}
            aria-label={`Oynatıcı ayarları · ${prefs.rate}x · ${prefs.seekStep}s`}
            aria-pressed={menu === "settings"}
            className={BTN}
          >
            <Gauge className="size-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu("sources")}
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
            onClick={() => onToggleMenu("quality")}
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
            onClick={onToggleMute}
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
            onChange={(event) => onVolume(Number(event.target.value))}
            aria-label="Ses düzeyi"
            className="hidden h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/30 accent-accent sm:block"
          />

          <button
            type="button"
            onClick={onTogglePip}
            aria-label="Küçük pencere"
            className={`${BTN} hidden sm:grid`}
          >
            <PictureInPicture2 className="size-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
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
    </>
  );
}
