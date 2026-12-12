"use client";

import { useCallback, useEffect, useState } from "react";

interface Flag {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
}

/** Acil durum anahtarları. Kapatılan özellik anında (en geç ~15 sn içinde) durur; okuma her zaman açık kalır. */
export function FlagManager() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchFlags = useCallback(async (): Promise<Flag[]> => {
    const response = await fetch("/api/admin/flags");
    const data = (await response.json().catch(() => ({}))) as { flags?: Flag[] };
    if (!response.ok || !data.flags) throw new Error();
    return data.flags;
  }, []);

  const load = useCallback(async () => {
    try {
      setFlags(await fetchFlags());
      setError(null);
    } catch {
      setError("Bayraklar yüklenemedi.");
    }
  }, [fetchFlags]);

  useEffect(() => {
    let alive = true;
    fetchFlags()
      .then((rows) => {
        if (alive) setFlags(rows);
      })
      .catch(() => {
        if (alive) setError("Bayraklar yüklenemedi.");
      });
    return () => {
      alive = false;
    };
  }, [fetchFlags]);

  async function toggle(flag: Flag) {
    setBusyKey(flag.key);
    setError(null);
    try {
      const response = await fetch("/api/admin/flags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: flag.key, enabled: !flag.enabled }),
      });
      if (!response.ok) throw new Error();
      await load();
    } catch {
      setError("Değiştirilemedi. Tekrar dene.");
    } finally {
      setBusyKey(null);
    }
  }

  if (flags === null) return error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">Yükleniyor…</p>;

  return (
    <div className="flex flex-col gap-2">
      {flags.map((flag) => (
        <div key={flag.key} className="flex items-center gap-3 rounded-card bg-muted p-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{flag.label}</p>
            <p className="text-xs text-muted-foreground">{flag.description}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={flag.enabled}
            aria-label={`${flag.label}: ${flag.enabled ? "açık" : "kapalı"}`}
            disabled={busyKey !== null}
            onClick={() => void toggle(flag)}
            className={`h-11 shrink-0 rounded-control px-5 text-sm font-semibold ring-1 ring-foreground/12 disabled:opacity-50 ${flag.enabled ? "bg-foreground text-background" : "bg-foreground/5"}`}
          >
            {flag.enabled ? "Açık" : "Kapalı"}
          </button>
        </div>
      ))}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
