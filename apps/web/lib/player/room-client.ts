"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomStatePayload } from "@/lib/rooms/rooms";

/**
 * Birlikte izleme odası istemcisi.
 *
 * Sunucudaki oda durumunu 1,5 saniyede bir yoklar, sohbeti ve üye listesini getirir.
 * Oda sahibi oynatma durumunu (`playing`, `positionSec`) yayınlar; diğerleri bu duruma uyar:
 * oda sahibi duraklatınca herkes durur, oda sahibi X saniyeye sarınca herkes X saniyeye gider.
 * Konum farkı 2,5 saniyeden fazlaysa düzeltilir, küçük farklar izlemeyi kesmez.
 */

const POLL_MS = 1_500;
const DRIFT_LIMIT_SEC = 2.5;

export type RoomMessage = RoomStatePayload["messages"][number];

interface UseWatchRoomOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  signedIn: boolean;
  /** Sayfa açılırken adres çubuğunda oda kodu varsa. */
  initialCode?: string | null;
}

export function useWatchRoom({ videoRef, signedIn, initialCode = null }: UseWatchRoomOptions) {
  const [code, setCode] = useState<string | null>(initialCode);
  const [state, setState] = useState<RoomStatePayload | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** Tam ekranda sohbet balonları gizlenebilir. */
  const [bubblesVisible, setBubblesVisible] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const lastMessageIdRef = useRef(0);
  const lastSyncRef = useRef("");

  const reset = useCallback(() => {
    setCode(null);
    setState(null);
    setMessages([]);
    setError(null);
    lastMessageIdRef.current = 0;
    lastSyncRef.current = "";
  }, []);

  /** Odaya katıl. Şifre gerekiyorsa `wrong_password` döner. */
  const join = useCallback(
    async (rawCode: string, password?: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) return { ok: false, error: "Oda kodu boş." };
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(normalized)}`, {
          method: password ? "POST" : "GET",
          headers: password ? { "Content-Type": "application/json" } : undefined,
          body: password ? JSON.stringify({ action: "join", password }) : undefined,
          credentials: "include",
          cache: "no-store",
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          const key = typeof data?.error === "string" ? data.error : "server_error";
          return { ok: false, error: key };
        }
        const payload = data as RoomStatePayload;
        setCode(normalized);
        setState(payload);
        setMessages(payload.messages);
        lastMessageIdRef.current = payload.messages.at(-1)?.id ?? 0;
        setError(null);
        return { ok: true };
      } catch {
        return { ok: false, error: "network" };
      }
    },
    [],
  );

  const create = useCallback(
    async (input: {
      animeId: number;
      episodeNumber: number;
      visibility: "public" | "link" | "private";
      password?: string;
      maxMembers?: number;
      chatEnabled?: boolean;
    }): Promise<{ ok: boolean; code?: string; error?: string }> => {
      try {
        const response = await fetch("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          credentials: "include",
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || typeof data?.room?.code !== "string") {
          return { ok: false, error: typeof data?.error === "string" ? data.error : "server_error" };
        }
        await join(data.room.code);
        return { ok: true, code: data.room.code };
      } catch {
        return { ok: false, error: "network" };
      }
    },
    [join],
  );

  const leave = useCallback(async () => {
    if (code) {
      await fetch(`/api/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave" }),
      }).catch(() => undefined);
    }
    reset();
  }, [code, reset]);

  const sendMessage = useCallback(
    async (body: string) => {
      if (!code) return;
      const text = body.trim();
      if (!text) return;
      const response = await fetch(`/api/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "message", body: text }),
      }).catch(() => null);
      if (!response) return;
      const data = await response.json().catch(() => null);
      if (response.ok && data?.message) {
        const message = data.message as RoomMessage;
        setMessages((current) =>
          current.some((item) => item.id === message.id) ? current : [...current, message].slice(-80),
        );
        lastMessageIdRef.current = Math.max(lastMessageIdRef.current, message.id);
      }
    },
    [code],
  );

  const updateSettings = useCallback(
    async (patch: {
      visibility?: "public" | "link" | "private";
      password?: string;
      maxMembers?: number;
      chatEnabled?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!code) return { ok: false };
      const response = await fetch(`/api/rooms/${encodeURIComponent(code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }).catch(() => null);
      if (!response) return { ok: false, error: "network" };
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        return { ok: false, error: typeof data?.error === "string" ? data.error : "server_error" };
      }
      setState(data as RoomStatePayload);
      return { ok: true };
    },
    [code],
  );

  const closeRoom = useCallback(async () => {
    if (!code) return;
    await fetch(`/api/rooms/${encodeURIComponent(code)}`, { method: "DELETE" }).catch(() => undefined);
    reset();
  }, [code, reset]);

  /* --------------------------------------------------------- durum yoklama */

  useEffect(() => {
    if (!code || !signedIn) return;
    let stopped = false;
    let timer: number | null = null;

    const tick = async () => {
      try {
        const me = videoRef.current;
        const response = await fetch(
          `/api/rooms/${encodeURIComponent(code)}?since=${lastMessageIdRef.current}`,
          { credentials: "include", cache: "no-store" },
        );
        if (response.status === 404 || response.status === 410) {
          if (!stopped) {
            setError("room_closed");
            setCode(null);
            setState(null);
          }
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as RoomStatePayload;
        if (stopped) return;

        setState(data);
        if (data.messages.length > 0) {
          setMessages((current) => {
            const seen = new Set(current.map((item) => item.id));
            const next = [...current, ...data.messages.filter((item) => !seen.has(item.id))];
            return next.slice(-80);
          });
          lastMessageIdRef.current = Math.max(
            lastMessageIdRef.current,
            data.messages[data.messages.length - 1]?.id ?? 0,
          );
        }

        /* ------------------------------------------------- oda sahibi yayın */
        if (data.self.isHost && me) {
          const payload = { playing: !me.paused, positionSec: Math.floor(me.currentTime || 0) };
          const key = `${payload.playing}:${Math.round(payload.positionSec / 2)}`;
          if (key !== lastSyncRef.current) {
            lastSyncRef.current = key;
            void fetch(`/api/rooms/${encodeURIComponent(code)}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "sync", ...payload }),
            }).catch(() => undefined);
          }
          return;
        }

        /* ------------------------------------------------- konuk senkron */
        if (!data.self.isHost && me) {
          const elapsedSec = data.room.isPlaying
            ? (Date.now() - new Date(data.room.positionAt).getTime()) / 1000
            : 0;
          const expected = data.room.positionSec + elapsedSec;
          const drift = Math.abs((me.currentTime || 0) - expected);
          const outOfSync =
            drift > DRIFT_LIMIT_SEC ||
            (data.room.isPlaying === me.paused && data.room.positionSec >= 0 && drift > 0.4) ||
            (!data.room.isPlaying && !me.paused);

          if (outOfSync) {
            if (data.room.isPlaying) {
              if (drift > DRIFT_LIMIT_SEC) {
                try {
                  me.currentTime = expected;
                } catch {
                  /* konum yazılamazsa akış devam eder */
                }
              }
              if (me.paused) void me.play().catch(() => undefined);
            } else {
              if (!me.paused) me.pause();
              if (drift > 0.8) {
                try {
                  me.currentTime = data.room.positionSec;
                } catch {
                  /* konum yazılamazsa duraklatılmış kalır */
                }
              }
            }
          }
        }
      } catch {
        /* ağ hatası: sonraki turda tekrar denenir */
      }
    };

    void tick();
    timer = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      if (timer !== null) window.clearInterval(timer);
    };
  }, [code, signedIn, videoRef]);

  /* ----------------------------------------------------------------- sohbet */

  useEffect(() => {
    if (!code) return;
    const timer = window.setInterval(() => {
      void fetch(`/api/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [code]);

  return {
    code,
    state,
    room: state?.room ?? null,
    messages,
    error,
    setError,
    bubblesVisible,
    setBubblesVisible,
    chatOpen,
    setChatOpen,
    join,
    create,
    leave,
    sendMessage,
    updateSettings,
    closeRoom,
  };
}

export type WatchRoom = ReturnType<typeof useWatchRoom>;

/** Oda hata kodlarının Türkçe karşılıkları. */
export const ROOM_ERRORS: Record<string, string> = {
  wrong_password: "Şifre yanlış.",
  password_required: "Bu oda şifreli. Şifreyi gir.",
  room_full: "Oda dolu.",
  room_closed: "Oda kapandı.",
  not_member: "Bu odada değilsin.",
  chat_disabled: "Bu odada sohbet kapalı.",
  unauthorized: "Odaya katılmak için giriş yap.",
  network: "Bağlantı kurulamadı. Tekrar dene.",
  server_error: "Bir şeyler ters gitti. Tekrar dene.",
};

export function roomErrorText(code: string | undefined): string {
  return (code && ROOM_ERRORS[code]) || ROOM_ERRORS.server_error!;
}
