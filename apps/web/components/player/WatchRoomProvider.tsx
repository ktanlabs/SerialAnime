"use client";

import { createContext, useContext, useRef, useState } from "react";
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const room = useWatchRoom({ videoRef: videoRef as never, signedIn, initialCode: initialCode ?? null });

  return (
    <WatchRoomContext.Provider value={{ videoRef, room, panelOpen, setPanelOpen }}>
      {children}
    </WatchRoomContext.Provider>
  );
}