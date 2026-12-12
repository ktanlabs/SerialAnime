"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, X } from "lucide-react";

interface FollowRequestRowProps {
  requesterId: string;
  username: string;
  /** İşlem bitince satır listeden kalkar. */
  onResolved?: (username: string) => void;
}

/**
 * Bildirimlerdeki tek takip isteği: profil bağlantısı + onayla/reddet.
 * Sunucu `/api/users/:username/follow-request` uçunu kullanır.
 */
export function FollowRequestRow({ requesterId, username, onResolved }: FollowRequestRowProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function respond(accept: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/users/${username}/follow-request`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterUsername: username, accept }),
      });
      if (!response.ok) throw new Error();
      setDone(true);
      onResolved?.(username);
    } catch {
      setError("İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return null;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-muted-foreground">
        {username.slice(0, 1).toLocaleUpperCase("tr")}
      </span>
      <div className="min-w-0 flex-1">
        <Link href={`/u/${username}`} className="block truncate text-sm font-semibold hover:underline">
          @{username}
        </Link>
        <p className="text-xs text-muted-foreground">Seni takip etmek istiyor</p>
        {error ? (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 gap-1.5">
        <button
          type="button"
          onClick={() => void respond(true)}
          disabled={busy}
          className="inline-flex h-9 items-center gap-1 rounded-control bg-primary px-3 text-[0.8125rem] font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Check className="size-3.5" aria-hidden="true" />
          Onayla
        </button>
        <button
          type="button"
          onClick={() => void respond(false)}
          disabled={busy}
          className="grid size-9 place-items-center rounded-control border border-border bg-card text-muted-foreground hover:bg-muted disabled:opacity-60"
          aria-label="Reddet"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <span className="sr-only">{requesterId}</span>
    </li>
  );
}
