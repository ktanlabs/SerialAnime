"use client";

import {
  Captions,
  Gauge,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "@/lib/player/sources";
import { cn } from "@/lib/core/cn";
import type { PlayerMenuKind } from "@/components/player/PlayerMenus";

/** Kontrol düğmeleri: mobilde 36 px, masaüstünde 40 px dokunma alanı. */
const BTN =
  "grid size-9 shrink-0 place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:bg-white/25 sm:size-10";

interface PlayerControlsProps {
  title: string;
  episodeNumber: number;
  controlled: boolean;
  progress: number;
  bufferedPercent: number;
  currentTime: number;
  duration: number;
  playing: boolean;
  muted: boolean;
  volume: number;
  subtitleLabel: string;
  subtitleOn: boolean;
  isFullscreen: boolean;
  menu: PlayerMenuKind | null;
  onTogglePlay: () => void;
  onSeek: (value: number) => void;
  onToggleMute: () => void;
  onVolume: (value: number) => void;
  onToggleMenu: (kind: PlayerMenuKind) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  /** Kontrol çubuğu üzerindeyken gizlenme durur. */
  onControlsEnter: () => void;
  /** Çubuktan çıkınca gizlenme sayacı yeniden başlar. */
  onControlsLeave: () => void;
}

/**
 * Oynatıcının alt çubuğu — en az düğme, en çok video.
 *
 * Yalnızca oynat/duraklat, zaman, ilerleme, altyazı, ayarlar (kaynak, kalite, hız burada),
 * ses ve tam ekran vardır. Sağlayıcı adı, kaynak adı ve başlık alt çubukta yazmaz.
 */
export function PlayerControls({
  title,
  episodeNumber,
  controlled,
  progress,
  bufferedPercent,
  currentTime,
  duration,
  playing,
  muted,
  volume,
  subtitleLabel,
  subtitleOn,
  isFullscreen,
  menu,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onVolume,
  onToggleMenu,
  onTogglePip,
  onToggleFullscreen,
  onControlsEnter,
  onControlsLeave,
}: PlayerControlsProps) {
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-8 transition-opacity duration-200 sm:px-3 sm:pb-2.5 sm:pt-10 ${
        controlled ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onPointerEnter={onControlsEnter}
      onPointerLeave={onControlsLeave}
    >
      <div className="group/bar relative mb-1 h-1 w-full rounded-full bg-white/20 transition-[height] duration-150 hover:h-1.5 sm:mb-1.5">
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
          aria-label={`İlerleme: ${title} ${episodeNumber}. bölüm`}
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

        <span className="ml-0.5 shrink-0 text-[0.68rem] font-semibold tabular-nums text-white/85 sm:ml-1.5 sm:text-xs">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-0 sm:gap-1">
          <button
            type="button"
            onClick={() => onToggleMenu("subtitles")}
            aria-label={`Altyazı: ${subtitleLabel}`}
            aria-pressed={subtitleOn}
            className={cn(BTN, subtitleOn && "text-primary")}
          >
            <Captions className="size-[1.15rem]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu("settings")}
            aria-label="Oynatıcı ayarları"
            aria-pressed={menu === "settings"}
            className={BTN}
          >
            <Gauge className="size-[1.15rem]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
            className={cn(BTN, "hidden sm:grid")}
          >
            <VolumeIcon className="size-[1.15rem]" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => onVolume(Number(event.target.value))}
            aria-label="Ses düzeyi"
            className="hidden h-1 w-14 cursor-pointer appearance-none rounded-full bg-white/30 accent-accent sm:block"
          />

          <button
            type="button"
            onClick={onTogglePip}
            aria-label="Küçük pencere"
            className={cn(BTN, "hidden sm:grid")}
          >
            <PictureInPicture2 className="size-[1.15rem]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Tam ekrandan çık" : "Tam ekran"}
            className={BTN}
          >
            {isFullscreen ? (
              <Minimize className="size-[1.15rem]" aria-hidden="true" />
            ) : (
              <Maximize className="size-[1.15rem]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
