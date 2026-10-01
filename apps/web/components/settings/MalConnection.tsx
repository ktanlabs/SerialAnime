"use client";

import { useState } from "react";

interface MalConnectionProps {
  initialLink: { malUsername: string } | null;
}

export function MalConnection({ initialLink }: MalConnectionProps) {
  const [link, setLink] = useState(initialLink);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function disconnect() {
    setDisconnecting(true);
    setError(null);
    try {
      const response = await fetch("/api/integrations/mal/disconnect", { method: "POST" });
      if (!response.ok) throw new Error();
      setLink(null);
    } catch {
      setError("Bağlantı kaldırılamadı. Tekrar dene.");
    } finally {
      setDisconnecting(false);
    }
  }

  if (link) {
    return (
      <div className="flex items-center justify-between">
        <p className="text-sm">
          Bağlı hesap: <span className="font-semibold">{link.malUsername}</span>
        </p>
        <button
          type="button"
          onClick={() => void disconnect()}
          disabled={disconnecting}
          className="h-9 rounded-full bg-surface-2 px-4 text-sm font-semibold disabled:opacity-60"
        >
          {disconnecting ? "…" : "Bağlantıyı kaldır"}
        </button>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-muted">Puanlarını ve listeni MyAnimeList ile bağla.</p>
      <a
        href="/api/integrations/mal/start"
        className="mt-3 inline-flex h-10 items-center rounded-full bg-surface-2 px-5 text-sm font-semibold"
      >
        MyAnimeList&apos;i Bağla
      </a>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
