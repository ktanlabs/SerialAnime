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
 * `--header-h` bir custom property olduğu için `getComputedStyle` ham tokeni ("calc(4rem + 0px)")
 * döndürür; safe-area dahil gerçek piksel değerini geçici bir ölçüm kutusuyla alırız.
 */
function resolveHeaderHeight(): number {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;height:var(--header-h);";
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
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const onEpisodePage = pathname === session.pageHref;
  const docked = onEpisodePage && slot !== null && !isAuthRoute;

  // Mini oynatıcı: sürüklenebilir konum, çift tıkla küçülme, sağ kenara sürükleyince gizlenme.
  const [miniPos, setMiniPos] = useState<{ left: number; top: number } | null>(null);
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState(false);
  // Yerleşik oynatıcıya dönünce gizlenme durumu sıfırlanır (effect içinde senkron setState yerine türetilmiş durum).
  const [prevDocked, setPrevDocked] = useState(docked);
  if (prevDocked !== docked) {
    setPrevDocked(docked);
    if (docked) setHidden(false);
  }
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number; moved: boolean } | null>(null);
  const [dockedLayout, setDockedLayout] = useState<{
    left: number;
    docLeft: number;
    width: number;
    docTop: number;
    stickyTop: number;
  } | null>(null);
  const [stuck, setStuck] = useState(false);

  // Yerleşim (sol, genişlik, belge üstü) yalnızca düzen değişince ölçülür. Kaydırma sırasında
  // stil yazılmaz: yapışmadan önce oynatıcı belge içinde absolute durur ve sayfayla birlikte
  // tarayıcının kendi katmanında akar (sıfır gecikme), eşik geçilince fixed olarak başlığın
  // altına oturur. Böylece kare kare konum güncellemesinden doğan titreme oluşmaz.
  //
  // Duyuru şeridi, yazı tipi veya görsel yüklemesi gibi sayfa üstündeki yükseklik değişimleri
  // yuvayı kaydırır: gövde ve yuva izlenir, ölçüm tazelenir. Aksi hâlde oynatıcı eski
  // koordinatta kalıp yerinden 5-10 px kaymış görünür.
  useEffect(() => {
    if (!docked || !slot) {
      const frame = window.requestAnimationFrame(() => {
        setDockedLayout(null);
        setStuck(false);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!slot.isConnected) return;
      const rect = slot.getBoundingClientRect();
      if (!rect.width) return;
      const stickyTop = Math.round(resolveHeaderHeight() + 8);
      setDockedLayout((prev) => {
        const next = {
          left: Math.round(rect.left),
          docLeft: Math.round(rect.left + window.scrollX),
          width: Math.round(rect.width),
          docTop: Math.round(rect.top + window.scrollY),
          stickyTop,
        };
        return prev &&
          prev.left === next.left &&
          prev.docLeft === next.docLeft &&
          prev.width === next.width &&
          prev.docTop === next.docTop &&
          prev.stickyTop === next.stickyTop
          ? prev
          : next;
      });
      setStuck(rect.top <= stickyTop);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    void document.fonts?.ready.then(schedule).catch(() => undefined);
    const observer = new ResizeObserver(schedule);
    observer.observe(slot);
    if (document.body) observer.observe(document.body);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("load", schedule);
      observer.disconnect();
    };
  }, [docked, slot]);

  // Yalnızca yapışma eşiği geçilirken durum değişir; her karede stil yazılmaz.
  // Akışa (absolute) dönerken belge koordinatı o anki yerleşimden tazelenir: eski ölçümle
  // geri dönüp birkaç piksel zıplama olmaz. Sekme arka planda kalıp rAF ertelenirse diye
  // görünürlük değişiminde de yeniden kontrol edilir.
  useEffect(() => {
    if (!docked || !slot || !dockedLayout) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      if (!slot.isConnected) return;
      const rect = slot.getBoundingClientRect();
      const next = rect.top <= dockedLayout.stickyTop;
      if (next === stuck) return;
      setStuck(next);
      if (!next) {
        setDockedLayout((layout) =>
          layout
            ? {
                ...layout,
                left: Math.round(rect.left),
                docLeft: Math.round(rect.left + window.scrollX),
                width: Math.round(rect.width),
                docTop: Math.round(rect.top + window.scrollY),
              }
            : layout,
        );
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [docked, slot, dockedLayout, stuck]);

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
    // Sağ kenara yaklaşınca gizleme geri bildirimi: hafif saydamlık.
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
    // Ekranın en sağına sürüklendiyse gizlen; kenardaki okla geri açılır.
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

  const miniStyle = !docked && miniPos ? { left: miniPos.left, top: miniPos.top, right: "auto", bottom: "auto" } : undefined;

  return (
    <div
      ref={hostRef}
      data-global-player
      style={{
        ...(docked && dockedLayout
          ? {
              top: stuck ? dockedLayout.stickyTop : dockedLayout.docTop,
              left: stuck ? dockedLayout.left : dockedLayout.docLeft,
              width: dockedLayout.width,
            }
          : miniStyle),
        touchAction: docked ? undefined : "none",
        visibility: docked && !dockedLayout ? "hidden" : undefined,
      }}
      onPointerDown={!docked ? onDragStart : undefined}
      onPointerMove={!docked ? onDragMove : undefined}
      onPointerUp={!docked ? onDragEnd : undefined}
      onPointerCancel={!docked ? onDragEnd : undefined}
      onDoubleClick={!docked ? (event) => {
        if (isDragTarget(event.target)) setCompact((value) => !value);
      } : undefined}
      className={cn(
        docked
          ? cn(stuck ? "fixed" : "absolute", "z-30 overflow-hidden rounded-control")
          : compact
            ? "fixed z-[55] w-[min(13rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-white/12 bg-black shadow-[0_18px_50px_rgba(0,0,0,.6)]"
            : "fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.6rem)] right-3 z-[55] w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/12 bg-black shadow-[0_18px_50px_rgba(0,0,0,.5)] md:bottom-5 md:right-5",
        !docked && "cursor-grab active:cursor-grabbing",
      )}
    >
      {!docked ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-7 items-center justify-center bg-black/45 text-white/80 backdrop-blur-sm"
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
