"use client";

import { useCallback, useEffect, useState } from "react";
import { Laptop, Smartphone, Tablet } from "lucide-react";
import { describeUserAgent, relativeTimeTr, type DeviceKind } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";

interface SessionRow {
  token: string;
  userAgent: string | null;
  createdAt: string;
  updatedAt: string;
}

const DEVICE_ICON: Record<DeviceKind, typeof Laptop> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Laptop,
  unknown: Laptop,
};

function toIso(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

/** Açık oturumları (cihazları) listeler; tek tek ya da toplu kapatma. IP adresi gösterilmez. */
export function SessionManager() {
  const { data: current } = authClient.useSession();
  const currentToken = current?.session?.token ?? null;

  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [busyToken, setBusyToken] = useState<string | null>(null);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async (): Promise<SessionRow[]> => {
    const result = await authClient.listSessions();
    if (result.error || !result.data) throw new Error();
    return (result.data as unknown as Record<string, unknown>[]).map((item) => ({
      token: String(item.token),
      userAgent: typeof item.userAgent === "string" ? item.userAgent : null,
      createdAt: toIso(item.createdAt),
      updatedAt: toIso(item.updatedAt ?? item.createdAt),
    }));
  }, []);

  const load = useCallback(async () => {
    try {
      setSessions(await fetchSessions());
      setError(null);
    } catch {
      setSessions(null);
      setError("Oturumlar yüklenemedi. Sayfayı yenileyip tekrar dene.");
    }
  }, [fetchSessions]);

  useEffect(() => {
    let alive = true;
    fetchSessions()
      .then((rows) => {
        if (!alive) return;
        setSessions(rows);
        setError(null);
      })
      .catch(() => {
        if (!alive) return;
        setSessions(null);
        setError("Oturumlar yüklenemedi. Sayfayı yenileyip tekrar dene.");
      });
    return () => {
      alive = false;
    };
  }, [fetchSessions]);

  async function revoke(token: string) {
    setBusyToken(token);
    setError(null);
    try {
      const result = await authClient.revokeSession({ token });
      if (result.error) throw new Error();
      await load();
    } catch {
      setError("Oturum kapatılamadı. Tekrar dene.");
    } finally {
      setBusyToken(null);
    }
  }

  async function revokeOthers() {
    setBusyToken("*");
    setError(null);
    try {
      const result = await authClient.revokeOtherSessions();
      if (result.error) throw new Error();
      setConfirmingAll(false);
      await load();
    } catch {
      setError("Oturumlar kapatılamadı. Tekrar dene.");
    } finally {
      setBusyToken(null);
    }
  }

  if (sessions === null) {
    return error ? (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    ) : (
      <p className="text-sm text-muted-foreground">Oturumlar yükleniyor…</p>
    );
  }

  const ordered = [...sessions].sort((a, b) => {
    if (a.token === currentToken) return -1;
    if (b.token === currentToken) return 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  const others = ordered.filter((session) => session.token !== currentToken);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Hesabına giriş yapılmış cihazlar. Tanımadığın bir oturumu kapatabilirsin.</p>

      <ul className="flex flex-col gap-2">
        {ordered.map((session) => {
          const info = describeUserAgent(session.userAgent);
          const Icon = DEVICE_ICON[info.device];
          const isCurrent = session.token === currentToken;
          return (
            <li key={session.token} className="flex items-center gap-3 rounded-card bg-muted p-3">
              <Icon className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {info.browser} · {info.os}
                  {isCurrent ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-primary">Bu cihaz</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  Son etkinlik {relativeTimeTr(session.updatedAt)} · giriş {relativeTimeTr(session.createdAt)}
                </p>
              </div>
              {isCurrent ? null : (
                <button
                  type="button"
                  disabled={busyToken !== null}
                  onClick={() => void revoke(session.token)}
                  className="h-11 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold disabled:opacity-50"
                >
                  {busyToken === session.token ? "…" : "Kapat"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {others.length > 0 ? (
        confirmingAll ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">Bu cihaz dışındaki {others.length} oturum kapatılsın mı?</span>
            <button
              type="button"
              disabled={busyToken !== null}
              onClick={() => void revokeOthers()}
              className="h-11 rounded-control bg-destructive px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busyToken === "*" ? "Kapatılıyor…" : "Evet, kapat"}
            </button>
            <button type="button" onClick={() => setConfirmingAll(false)} className="h-11 rounded-control bg-muted px-5 text-sm font-semibold">
              Vazgeç
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmingAll(true)} className="h-11 self-start rounded-control bg-muted px-5 text-sm font-semibold">
            Diğer tüm oturumları kapat
          </button>
        )
      ) : (
        <p className="text-sm text-muted-foreground">Başka açık oturum yok.</p>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
