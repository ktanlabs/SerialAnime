"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { PlayerControls } from "@/components/player/PlayerControls";
import { PlayerMenus } from "@/components/player/PlayerMenus";
import { PlayerSurface } from "@/components/player/PlayerSurface";
import { RoomBubbles, RoomChat, WatchRoomPanel } from "@/components/player/WatchRoomPanel";
import { useWatchRoom } from "@/lib/player/room-client";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import { cn } from "@/lib/core/cn";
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
}

/**
 * SerialAnime oynatıcısı. Gömülü çerçeve yok: akış sunucudan (`/api/player/stream`) imzalı proxy
 * yoluyla gelir, HLS m3u8'ler hls.js ile çözülür.
 *
 * Buradaki kabuk dokunma/klavye yüzeyini kurar, parçaları yerleştirir ve "oda ile izle"
 * katmanını bağlar (sohbet paneli, sohbet balonları).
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
}: AnimePlayerProps) {
  const roomCtx = useWatchRoomContext();
  const engine = usePlayerEngine({
    animeId,
    episodeNumber,
    signedIn,
    initialPositionSec,
    onSourcesChange,
    sourceRequest,
    nextEpisode,
    videoRef: roomCtx?.videoRef ?? undefined,
  });

  // Adres çubuğunda `?oda=KOD` varsa odaya kendiliğinden girilir (paylaşılan bağlantı).
  const [initialRoomCode] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const code = new URLSearchParams(window.location.search).get("oda");
    return code ? code.trim().toUpperCase() : null;
  });
  const localRoom = useWatchRoom({ videoRef: engine.videoRef, signedIn, initialCode: initialRoomCode });
  const room = roomCtx?.room ?? localRoom;
  const [localRoomPanel, setLocalRoomPanel] = useState(false);
  const roomPanel = roomCtx ? roomCtx.panelOpen : localRoomPanel;
  const setRoomPanel = roomCtx ? roomCtx.setPanelOpen : setLocalRoomPanel;

  const {
    shellRef,
    prefs,
    playing,
    muted,
    volume,
    currentTime,
    duration,
    levels,
    levelIndex,
    menu,
    setMenu,
    isFullscreen,
    activeSubtitle,
    activeQuality,
    heat,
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
    toggleMute,
    changeVolume,
    togglePip,
    toggleFullscreen,
    selectLevel,
    selectSubtitle,
    selectSource,
    updatePrefs,
  } = engine;

  const shellStyle: React.CSSProperties | undefined = isFullscreen
    ? {
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100dvh",
        maxWidth: "none",
        maxHeight: "none",
        aspectRatio: "auto",
        margin: 0,
        padding: 0,
        borderRadius: 0,
        zIndex: 2147483647,
        background: "#000",
      }
    : undefined;

  const hasQuality = levels.length > 0 || healthySources.length > 1;

  const sharePath =
    typeof window !== "undefined" ? `${window.location.pathname}` : "";

  const shell = (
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
      style={shellStyle}
      className={cn(
        "group/player relative select-none overflow-hidden bg-black outline-none touch-manipulation [&::backdrop]:bg-black",
        isFullscreen
          ? "fixed inset-0 z-[2147483647] h-[100dvh] w-screen max-h-none max-w-none aspect-auto rounded-none"
          : "aspect-video max-h-[calc(100dvh-9rem)] w-full rounded-control focus-visible:ring-2 focus-visible:ring-primary [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:max-w-none [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none",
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
        controlled={controlled}
        progress={progress}
        bufferedPercent={bufferedPercent}
        currentTime={currentTime}
        duration={duration}
        playing={playing}
        muted={muted}
        volume={volume}
        subtitleLabel={subtitleLabel}
        subtitleOn={activeSubtitle !== -1}
        qualityLabel={activeQuality}
        hasQuality={hasQuality}
        isFullscreen={isFullscreen}
        menu={menu}
        heat={heat}
        roomActive={Boolean(room.code)}
        roomChatOpen={room.chatOpen}
        onOpenRoom={() => {
          setRoomPanel(true);
          setMenu(null);
        }}
        onToggleRoomChat={() => room.setChatOpen((value) => !value)}
        onTogglePlay={togglePlay}
        onSeek={seekTo}
        onToggleMute={toggleMute}
        onVolume={changeVolume}
        onToggleMenu={(kind) => setMenu(menu === kind ? null : kind)}
        onTogglePip={togglePip}
        onToggleFullscreen={toggleFullscreen}
        onControlsEnter={keepControls}
        onControlsLeave={releaseControls}
      />

      {/* Sohbet balonları: tam ekranda da ekranın üstüne düşer, kapatılabilir. */}
      <RoomBubbles room={room} />

      {/* Tam ekran olmayan sohbet paneli: oda açıksa sağ kenarda. */}
      {room.code && room.room?.chatEnabled && room.chatOpen ? (
        <div className="absolute right-2 top-12 bottom-16 z-30 w-[min(18rem,82%)] overflow-hidden rounded-surface border border-white/15 bg-black/70 backdrop-blur-md sm:right-4">
          <RoomChat room={room} disabled={!room.room?.chatEnabled} />
        </div>
      ) : null}

      {/* Balonlar kapatıldıysa küçük bir açma düğmesi köşede durur. */}
      {room.code && room.room?.chatEnabled && !room.bubblesVisible ? (
        <button
          type="button"
          onClick={() => room.setBubblesVisible(true)}
          aria-label="Sohbet balonlarını göster"
          className="absolute left-2.5 top-3 z-40 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[0.65rem] font-semibold text-white/85 backdrop-blur transition-colors hover:bg-black/75 sm:left-4 sm:top-4"
        >
          <MessageCircle className="size-3" aria-hidden="true" />
          Sohbet
        </button>
      ) : null}

      <WatchRoomPanel
        open={roomPanel}
        onClose={() => setRoomPanel(false)}
        room={room}
        animeId={animeId}
        episodeNumber={episodeNumber}
        title={title}
        signedIn={signedIn}
        sharePath={sharePath}
      />
    </div>
  );

  return shell;
}
