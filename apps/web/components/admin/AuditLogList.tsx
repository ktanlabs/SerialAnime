"use client";

import { useEffect, useState } from "react";
import { relativeTimeTr } from "@serialanime/shared";
import { useIsClient } from "@/lib/core/use-is-client";

interface Entry {
  id: number;
  actorUsername: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: string | null;
  createdAt: string;
}

export function AuditLogList() {
  const isClient = useIsClient();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/admin/audit-log", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ entries: Entry[] }>) : Promise.reject()))
      .then((data) => setEntries(data.entries))
      .catch(() => setError(true));
  }, []);

  if (error) return <p className="text-sm text-danger">Denetim günlüğü yüklenemedi.</p>;
  if (entries === null) return <div className="h-24 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Günlük yükleniyor" />;
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Henüz kayıt yok.</p>;

  return (
    <ul className="flex flex-col gap-1">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-xl border border-line bg-surface px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">
              @{entry.actorUsername ?? "?"} · {entry.action}
            </span>
            <span className="text-muted-foreground">{isClient ? relativeTimeTr(entry.createdAt) : ""}</span>
          </div>
          {entry.targetType ? (
            <p className="text-muted-foreground">
              {entry.targetType} #{entry.targetId}
            </p>
          ) : null}
          {entry.metadata ? <p className="break-all font-mono text-muted-foreground">{entry.metadata}</p> : null}
        </li>
      ))}
    </ul>
  );
}
