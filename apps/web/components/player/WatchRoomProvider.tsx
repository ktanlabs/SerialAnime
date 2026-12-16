"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useWatchRoom } from "@/lib/player/room-client";
import type { WatchRoom } from "@/lib/player/room-client";

interface WatchRoomContextValue {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  room: WatchRoom;
  panelOpen: boolean;
  setPanelOpen: (value: boolean) => void;
}

const WatchRoomContext = createContext<WatchRoomContextValue | null>(null);

export function useWatchRoomContext(): WatchRoomContextValue | null {
  return useContext(WatchRoomContext);
}

export function WatchRoomProvider({
  children,
  signedIn,
  initialCode,
}: {
  children: React.ReactNode;
  signedIn: boolean;
  initialCode?: string | null;
}) {
  const pathname = usePathname();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const room = useWatchRoom({ videoRef: videoRef as never, signedIn, initialCode: initialCode ?? null });
  const autoJoinedRef = useRef<string | null>(null);

  // Paylaşılan bağlantıdaki `?oda=KOD` adresini izler. Rota değişince bir kez katılır;
  // kullanıcı odadan ayrılsa bile aynı sayfada kendiliğinden tekrar katılmaz.
  useEffect(() => {
    if (!signedIn) return;
    const code = new URLSearchParams(window.location.search).get("oda")?.trim().toUpperCase() || null;
    if (!code) {
      autoJoinedRef.current = null;
      return;
    }
    if (code === autoJoinedRef.current) return;
    autoJoinedRef.current = code;
    if (room.code !== code) void room.join(code);
  }, [pathname, signedIn, room]);

  return (
    <WatchRoomContext.Provider value={{ videoRef, room, panelOpen, setPanelOpen }}>
      {children}
    </WatchRoomContext.Provider>
  );
}