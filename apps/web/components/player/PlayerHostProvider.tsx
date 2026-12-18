"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, GripHorizontal } from "lucide-react";
import { AnimePlayer } from "@/components/player/AnimePlayer";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import { computeDockedPlayerRect } from "@/lib/player/segments";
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

/**
 * Üst çubuğun (`#header`) gerçek alt kenarını döndürür. Sabit `--header-h` tahmini
 * padding ve kenarlık nedeniyle 8–10 px saparak oynatıcıyı başlığın altına sokabiliyordu.
 */
function resolveHeaderBottom(): number {
  const header = document.getElementById("header");
  if (header) {
    const rect = header.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > 0) return rect.bottom;
  }
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;height:var(--header-h);";
  document.body.appendChild(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height || 64;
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
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  const onEpisodePage = pathname === session.pageHref;
  const docked = onEpisodePage && slot !== null && !isAuthRoute;

  const [playerFullscreen, setPlayerFullscreen] = useState(false);
  const [miniPos, setMiniPos] = useState<{ left: number; top: number } | null>(null);
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [prevDocked, setPrevDocked] = useState(docked);
  if (prevDocked !== docked) {
    setPrevDocked(docked);
    if (docked) setHidden(false);
  }
  const dragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  // Yerleşim her karede React `setState` tetiklemeden doğrudan DOM stiline yazılır:
  // - `position: fixed` her zaman korunur; `absolute` ↔ `fixed` geçiş titremesi ve gecikmesi biter.
  // - `transform` kullanılmaz; böylece tam ekran `fixed inset-0` alt öğesi kırpılmaz.
  // - Kısa yatay mobil ekranlarda yapışkan sabitleme otomatik kapanır (içerik erişilebilir kalır).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (!docked) {
      host.style.visibility = "";
      host.style.boxShadow = "";
      host.removeAttribute("data-stuck");
      return;
    }

    if (playerFullscreen) {
      host.style.top = "0px";
      host.style.left = "0px";
      host.style.right = "0px";
      host.style.bottom = "0px";
      host.style.width = "100vw";
      host.style.height = "100dvh";
      host.style.visibility = "visible";
      host.style.boxShadow = "";
      host.removeAttribute("data-stuck");
      return;
    }

    if (!slot) {
      host.style.visibility = "hidden";
      return;
    }

    let frame = 0;
    const syncPosition = () => {
      frame = 0;
      if (!slot.isConnected || !hostRef.current) return;
      const rect = slot.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        host.style.visibility = "hidden";
        return;
      }

      const headerBottom = resolveHeaderBottom();
      const layout = computeDockedPlayerRect({
        slotRect: rect,
        headerBottom,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        gap: 8,
      });

      host.style.top = `${layout.top}px`;
      host.style.left = `${layout.left}px`;
      host.style.right = "auto";
      host.style.bottom = "auto";
      host.style.width = `${layout.width}px`;
      host.style.height = `${layout.height}px`;
      host.style.visibility = "visible";

      if (layout.stuck) {
        host.dataset.stuck = "true";
        host.style.boxShadow = "0 12px 32px -8px rgba(0, 0, 0, 0.55)";
      } else {
        delete host.dataset.stuck;
        host.style.boxShadow = "";
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(syncPosition);
    };

    // İlk yerleşimi bir kare beklemeden hemen uygula.
    syncPosition();

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("orientationchange", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    document.addEventListener("visibilitychange", schedule);
    void document.fonts?.ready.then(schedule).catch(() => undefined);

    const observer = new ResizeObserver(schedule);
    observer.observe(slot);
    if (document.body) observer.observe(document.body);
    const header = document.getElementById("header");
    if (header) observer.observe(header);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      observer.disconnect();
    };
  }, [docked, slot, playerFullscreen]);

  function isDragTarget(target: EventTarget | null): boolean {
    const node = target as HTMLElement | null;
    return !node?.closest("button, a, input, select, textarea, video, canvas, [data-no-drag]");
  }

  function onDragStart(event: ReactPointerEvent<HTMLDivElement>) {
    const host = hostRef.current;
    if (!host || !isDragTarget(event.target)) return;
    const rect = host.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
    };
    host.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const host = hostRef.current;
    if (!drag || !host || drag.pointerId !== event.pointerId) return;
    const rect = host.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    const left = Math.min(maxLeft, Math.max(8, event.clientX - drag.offsetX));
    const top = Math.min(maxTop, Math.max(8, event.clientY - drag.offsetY));
    host.style.opacity = window.innerWidth - (left + rect.width) < 28 ? "0.55" : "1";
    drag.moved = true;
    setMiniPos({ left, top });
  }

  function onDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const host = hostRef.current;
    dragRef.current = null;
    if (!drag || !host) return;
    host.style.opacity = "1";
    if (drag.pointerId === event.pointerId) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* yoksay */
      }
    }
    if (event.type === "pointercancel" || !drag.moved) return;
    const rect = host.getBoundingClientRect();
    if (window.innerWidth - rect.left < 56) {
      setHidden(true);
      setMiniPos(null);
    }
  }

  if (isAuthRoute) return null;

  if (!docked && hidden) {
    return (
      <button
        type="button"
        onClick={() => setHidden(false)}
        aria-label="Mini oynatıcıyı aç"
        title="Mini oynatıcıyı aç"
        className="fixed right-0 top-1/2 z-[55] grid h-14 w-8 -translate-y-1/2 place-items-center rounded-l-control border border-r-0 border-border bg-card text-foreground shadow-float"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
    );
  }

  const miniStyle =
    !docked && miniPos
      ? { left: miniPos.left, top: miniPos.top, right: "auto", bottom: "auto" }
      : undefined;

  return (
    <div
      ref={hostRef}
      data-global-player
      data-docked={docked ? "true" : "false"}
      style={{
        ...miniStyle,
        touchAction: docked ? undefined : "none",
      }}
      onPointerDown={!docked ? onDragStart : undefined}
      onPointerMove={!docked ? onDragMove : undefined}
      onPointerUp={!docked ? onDragEnd : undefined}
      onPointerCancel={!docked ? onDragEnd : undefined}
      onDoubleClick={
        !docked
          ? (event) => {
              if (isDragTarget(event.target)) setCompact((value) => !value);
            }
          : undefined
      }
      className={cn(
        docked
          ? playerFullscreen
            ? "fixed inset-0 z-[100] overflow-hidden rounded-none bg-black"
            : "fixed z-30 overflow-hidden rounded-control bg-black ring-1 ring-white/5"
          : compact
            ? "fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.6rem)] right-3 z-[55] w-[min(13rem,calc(100vw-1.5rem))] overflow-hidden rounded-lg bg-black shadow-[0_18px_50px_rgba(0,0,0,.6)] ring-1 ring-white/10 md:bottom-5 md:right-5"
            : "fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.6rem)] right-3 z-[55] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl bg-black shadow-[0_18px_50px_rgba(0,0,0,.55)] ring-1 ring-white/10 md:bottom-5 md:right-5",
        !docked && "cursor-grab active:cursor-grabbing",
      )}
    >
      {!docked ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-6 items-center justify-center bg-black/40 text-white/75"
        >
          <GripHorizontal className="size-3.5" aria-hidden="true" />
        </div>
      ) : null}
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
        onFullscreenChange={setPlayerFullscreen}
      />
    </div>
  );
}

/**
 * Sitede tek bir oynatıcı örneği tutar. Bölüm sayfasındayken yuvaya yerleşir ve kaydırma
 * sırasında başlığın hemen altında sabitlenir; başka sayfaya geçince mini oynatıcıya dönüşür.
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
        ? createPortal(
            <GlobalPlayerLayer session={session} slot={slot} onClose={close} />,
            document.body,
          )
        : null}
    </PlayerHostContext.Provider>
  );
}
