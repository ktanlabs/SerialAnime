"use client";

import { PlayerControls } from "@/components/player/PlayerControls";
import { cn } from "@/lib/core/cn";
import { PlayerMenus } from "@/components/player/PlayerMenus";
import { PlayerSurface } from "@/components/player/PlayerSurface";
import { usePlayerEngine, type PlayerSourceInfo } from "@/components/player/usePlayerEngine";

export type { PlayerSourceInfo } from "@/components/player/usePlayerEngine";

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
  /** Bölüm bitince teklif edilecek sıradaki bölüm; yoksa (son bölüm) geçiş katmanı çıkmaz. */
  nextEpisode?: { number: number; href: string } | null;
  /** Kontrol çubuğundaki "önceki bölüm" düğmesi; ilk bölümde null. */
  prevEpisode?: { number: number; href: string } | null;
}

/**
 * SerialAnime oynatıcısı. Gömülü çerçeve yok: akış sunucudan (`/api/player/stream`) imzalı proxy
 * yoluyla gelir, HLS m3u8'ler hls.js ile çözülür.
 *
 * Bileşen üç parçadan oluşur:
 *  - `usePlayerEngine` — ağ, HLS, ilerleme kaydı, otomatik oynatma ve girdi davranışı,
 *  - `PlayerSurface` — video/tuval, üst katmanlar ve merkez düğmeler,
 *  - `PlayerMenus` + `PlayerControls` — ayar menüleri ve alt çubuk.
 *
 * Buradaki kabuk yalnızca dokunma/klavye yüzeyini kurar ve parçaları yerleştirir.
 */
export function AnimePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
  onSourcesChange,
  sourceRequest,
  nextEpisode = null,
  prevEpisode = null,
}: AnimePlayerProps) {
  const engine = usePlayerEngine({
    animeId,
    episodeNumber,
    signedIn,
    initialPositionSec,
    onSourcesChange,
    sourceRequest,
    nextEpisode,
  });

  const {
    shellRef,
    prefs,
    playing,
    muted,
    volume,
    currentTime,
    duration,
    provider,
    levels,
    levelIndex,
    menu,
    setMenu,
    isFullscreen,
    activeSubtitle,
    activeQuality,
    activeSource,
    healthySources,
    subtitleOptions,
    subtitleLabel,
    progress,
    bufferedPercent,
    controlled,
    sourceIndex,
    handleKeyDown,
    handleHover,
    handlePointerDown,
    handlePointerUp,
    endHold,
    showControls,
    keepControls,
    releaseControls,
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
  } = engine;

  return (
    <div
      ref={shellRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerMove={handleHover}
      onPointerUp={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onPointerEnter={handleHover}
      onFocus={showControls}
      aria-label={`${title} ${episodeNumber}. bölüm oynatıcısı`}
      className={cn(
        "group/player relative aspect-video max-h-[calc(100dvh-9rem)] w-full select-none overflow-hidden rounded-control bg-black outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:max-w-none [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none [&::backdrop]:bg-black",
        // iOS'ta native tam ekran yerine sayfa içi tam ekran: iOS kendi oynatıcısını açmaz.
        isFullscreen &&
          typeof document !== "undefined" &&
          document.fullscreenElement === null &&
          "fixed inset-0 z-50 h-full w-full max-w-none aspect-auto rounded-none",
      )}
    >
      <PlayerSurface
        engine={engine}
        title={title}
        episodeNumber={episodeNumber}
        posterUrl={posterUrl}
        nextEpisode={nextEpisode}
      />

      <PlayerMenus
        menu={menu}
        onClose={() => setMenu(null)}
        sources={healthySources}
        sourceIndex={sourceIndex}
        onSelectSource={selectSource}
        levels={levels}
        levelIndex={levelIndex}
        onSelectLevel={selectLevel}
        subtitleOptions={subtitleOptions}
        activeSubtitle={activeSubtitle}
        onSelectSubtitle={selectSubtitle}
        prefs={prefs}
        onUpdatePrefs={updatePrefs}
      />

      <PlayerControls
        title={title}
        episodeNumber={episodeNumber}
        prevEpisode={prevEpisode}
        nextEpisode={nextEpisode}
        controlled={controlled}
        progress={progress}
        bufferedPercent={bufferedPercent}
        currentTime={currentTime}
        duration={duration}
        playing={playing}
        muted={muted}
        volume={volume}
        provider={provider}
        prefs={prefs}
        subtitleLabel={subtitleLabel}
        subtitleOn={activeSubtitle !== -1}
        activeSource={activeSource}
        activeQuality={activeQuality}
        isFullscreen={isFullscreen}
        menu={menu}
        onTogglePlay={togglePlay}
        onSkip={skipBy}
        onSeek={seekTo}
        onToggleMute={toggleMute}
        onVolume={changeVolume}
        onUpdatePrefs={updatePrefs}
        onToggleMenu={(kind) => setMenu(menu === kind ? null : kind)}
        onTogglePip={togglePip}
        onToggleFullscreen={toggleFullscreen}
        onControlsEnter={keepControls}
        onControlsLeave={releaseControls}
      />
    </div>
  );
}
