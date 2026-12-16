"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimePlayer } from "@/components/player/AnimePlayer";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import { AUTH_ROUTES } from "@/lib/core/routes";
import { cn } from "@/lib/core/cn";

export interface PlayerSession {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
  nextEpisode: { number: number; href: string } | null;
  pageHref: string;
}

interface PlayerHostContextValue {
  attach: (session: PlayerSession, slot: HTMLDivElement | null) => void;
  detach: (slot: HTMLDivElement | null) => void;
}

const PlayerHostContext = createContext<PlayerHostContextValue | null>(null);

export function usePlayerHost(): PlayerHostContextValue | null {
  return useContext(PlayerHostContext);
}

function GlobalPlayerLayer({
  session,
  slot,
  onClose,
}: {
  session: PlayerSession;
  slot: HTMLDivElement | null;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const hostRef = useRef<HTMLDivElement>(null);
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const onEpisodePage = pathname === session.pageHref;
  const docked = onEpisodePage && slot !== null && !isAuthRoute;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!docked || !slot) {
      host.style.removeProperty("top");
      host.style.removeProperty("left");
      host.style.removeProperty("width");
      host.style.removeProperty("visibility");
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const node = hostRef.current;
      const target = slot;
      if (!node || !target) return;
      const rect = target.getBoundingClientRect();
      node.style.top = `${rect.top}px`;
      node.style.left = `${rect.left}px`;
      node.style.width = `${rect.width}px`;
      node.style.visibility = rect.width > 0 ? "visible" : "hidden";
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(slot);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [docked, slot]);

  if (isAuthRoute) return null;

  return (
    <div
      ref={hostRef}
      data-global-player
      className={cn(
        "fixed",
        docked
          ? "z-30 overflow-hidden rounded-control"
          : "bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.6rem)] right-3 z-[55] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/12 bg-black shadow-[0_18px_50px_rgba(0,0,0,.6)] md:bottom-5 md:right-5",
      )}
    >
      <AnimePlayer
        key={`${session.animeId}-${session.episodeNumber}`}
        animeId={session.animeId}
        episodeNumber={session.episodeNumber}
        title={session.title}
        posterUrl={session.posterUrl}
        signedIn={session.signedIn}
        initialPositionSec={session.initialPositionSec}
        nextEpisode={session.nextEpisode}
        pageHref={session.pageHref}
        mini={!docked}
        onCloseMini={onClose}
        onReturn={() => router.push(session.pageHref)}
      />
    </div>
  );
}

/**
 * Sitede tek bir oynatıcı örneği tutar. Bölüm sayfasındayken sayfadaki yuvaya yerleşir;
 * kullanıcı başka sayfaya geçince aynı `<video>` ve HLS bağlantısı yaşamaya devam eder,
 * sağ altta mini oynatıcıya dönüşür. Böylece konum, oda yoklaması ve sohbet kopmaz.
 */
export function PlayerHostProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<PlayerSession | null>(null);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const roomCtx = useWatchRoomContext();

  const attach = useCallback((next: PlayerSession, nextSlot: HTMLDivElement | null) => {
    setSession((current) => {
      if (
        current &&
        current.animeId === next.animeId &&
        current.episodeNumber === next.episodeNumber
      ) {
        // Aynı bölüm sayfasına dönüldü: oynatma durumunu koru, yalnızca sayfa bilgisini tazele.
        return {
          ...current,
          title: next.title,
          posterUrl: next.posterUrl,
          signedIn: next.signedIn,
          nextEpisode: next.nextEpisode,
          pageHref: next.pageHref,
        };
      }
      return next;
    });
    setSlot(nextSlot);
  }, []);

  const detach = useCallback((oldSlot: HTMLDivElement | null) => {
    setSlot((current) => (current && current === oldSlot ? null : current));
  }, []);

  const close = useCallback(() => {
    setSession(null);
    setSlot(null);
    if (roomCtx?.room.code) void roomCtx.room.leave();
  }, [roomCtx]);

  const value = useMemo(() => ({ attach, detach }), [attach, detach]);

  return (
    <PlayerHostContext.Provider value={value}>
      {children}
      {session && typeof document !== "undefined"
        ? createPortal(<GlobalPlayerLayer session={session} slot={slot} onClose={close} />, document.body)
        : null}
    </PlayerHostContext.Provider>
  );
}