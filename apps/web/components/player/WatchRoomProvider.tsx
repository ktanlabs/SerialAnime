"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Lock, X } from "lucide-react";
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

  // Şifreli odaya bağlantıyla gelindiğinde şifre penceresi.
  const [promptCode, setPromptCode] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);
  const [promptBusy, setPromptBusy] = useState(false);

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
    if (room.code !== code) {
      void room.join(code).then((result) => {
        if (!result.ok && (result.error === "password_required" || result.error === "wrong_password")) {
          setPassword("");
          setPromptError(null);
          setPromptCode(code);
        }
      });
    }
  }, [pathname, signedIn, room]);

  async function submitPassword() {
    if (!promptCode || promptBusy) return;
    if (!password.trim()) {
      setPromptError("Bu oda şifreli. Devam etmek için şifreyi gir.");
      return;
    }
    setPromptBusy(true);
    setPromptError(null);
    const result = await room.join(promptCode, password.trim());
    setPromptBusy(false);
    if (result.ok) {
      setPromptCode(null);
      setPassword("");
      return;
    }
    setPromptError(
      result.error === "wrong_password"
        ? "Şifre yanlış. Tekrar dene."
        : result.error === "room_full"
          ? "Oda dolu."
          : "Odaya katılınamadı. Tekrar dene.",
    );
  }

  return (
    <WatchRoomContext.Provider value={{ videoRef, room, panelOpen, setPanelOpen }}>
      {children}
      {promptCode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="oda-sifre-baslik"
          className="fixed inset-0 z-[90] grid place-items-center bg-black/60 px-4 backdrop-blur-sm"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submitPassword();
            }}
            className="w-full max-w-sm rounded-surface border border-border bg-card p-5 shadow-float"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/10 text-primary">
                <Lock className="size-5" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => setPromptCode(null)}
                aria-label="Kapat"
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <h2 id="oda-sifre-baslik" className="mt-3 text-lg font-bold tracking-tight">
              Bu oda şifreli
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              <span className="font-mono font-semibold text-foreground">{promptCode}</span> odasına katılmak
              için oda şifresini gir.
            </p>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoFocus
              autoComplete="off"
              placeholder="Oda şifresi"
              aria-label="Oda şifresi"
              className="mt-4 h-11 w-full rounded-control border border-border bg-background px-3 text-base outline-none focus:border-ring focus:ring-2 focus:ring-primary/25"
            />
            {promptError ? (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {promptError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={promptBusy}
              className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-control bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {promptBusy ? "Katılınıyor…" : "Odaya katıl"}
            </button>
          </form>
        </div>
      ) : null}
    </WatchRoomContext.Provider>
  );
}
