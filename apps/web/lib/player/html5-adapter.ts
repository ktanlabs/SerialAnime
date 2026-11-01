import type { PlayerAdapter, PlayerEvent } from "@/lib/player/types";

const DOM_EVENTS: Record<PlayerEvent, string> = {
  play: "play",
  pause: "pause",
  seek: "seeked",
  ended: "ended",
  timeupdate: "timeupdate",
};

/**
 * `<video>` öğesini ortak `PlayerAdapter` yüzeyine sarar. Birlikte izleme (Modül 4) ve ilerleme kaydı
 * oynatıcının iç ayrıntılarına değil, bu arayüze bağlanır.
 */
export function createHtml5Adapter(video: HTMLVideoElement): PlayerAdapter {
  return {
    play: () => video.play(),
    pause: () => video.pause(),
    seek: (seconds) => {
      video.currentTime = Math.max(0, seconds);
    },
    getTime: () => video.currentTime,
    getDuration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    on(event, listener) {
      const name = DOM_EVENTS[event];
      video.addEventListener(name, listener);
      return () => video.removeEventListener(name, listener);
    },
    destroy() {
      video.pause();
      video.removeAttribute("src");
      video.load();
    },
  };
}
