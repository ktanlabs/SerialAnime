"use client";

import { useEffect, useState } from "react";
import { relativeTimeTr, type BugReportStatus } from "@serialanime/shared";
import { useIsClient } from "@/lib/core/use-is-client";

interface BugItem {
  id: number;
  title: string;
  description: string;
  pageUrl: string;
  appVersion: string | null;
  buildId: string | null;
  createdAt: string;
}

const NEXT_ACTIONS: Array<{ status: BugReportStatus; label: string }> = [
  { status: "triaged", label: "İncelendi" },
  { status: "resolved", label: "Çözüldü" },
  { status: "wont_fix", label: "Düzeltilmeyecek" },
];

export function BugReportQueue() {
  const isClient = useIsClient();
  const [items, setItems] = useState<BugItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/admin/bug-reports?status=open", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ reports: BugItem[] }>) : Promise.reject()))
      .then((data) => setItems(data.reports))
      .catch(() => setError("Hata bildirimleri yüklenemedi."));
  }, []);

  async function setStatus(id: number, status: BugReportStatus) {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/bug-reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error();
      setItems((current) => current?.filter((item) => item.id !== id) ?? current);
    } catch {
      setError("Durum güncellenemedi. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <p className="text-sm text-danger">{error}</p>;
  if (items === null) return <div className="h-24 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Bildirimler yükleniyor" />;
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Açık hata bildirimi yok.</p>;

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-card border border-line bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{item.title}</span>
              <span className="text-xs text-muted-foreground">{isClient ? relativeTimeTr(item.createdAt) : ""}</span>
            </div>
            <p className="mt-1 whitespace-pre-line break-words">{item.description}</p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              {item.pageUrl} · {item.appVersion ?? "sürüm bilinmiyor"} · {item.buildId ?? "—"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {NEXT_ACTIONS.map((action) => (
                <button
                  key={action.status}
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void setStatus(item.id, action.status)}
                  className="h-9 min-w-0 flex-1 basis-[7rem] rounded-full bg-surface-2 text-xs font-semibold disabled:opacity-50"
                >
                  {action.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
