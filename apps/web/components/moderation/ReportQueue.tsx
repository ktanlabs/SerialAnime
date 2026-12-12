"use client";

import { useEffect, useState } from "react";
import { REPORT_REASON_LABELS, relativeTimeTr, type ReportReason, type ReportTargetType } from "@serialanime/shared";
import { useIsClient } from "@/lib/core/use-is-client";

interface ReportItem {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note: string | null;
  reporterUsername: string | null;
  createdAt: string;
}

const TARGET_LABELS: Record<ReportTargetType, string> = { post: "Gönderi", comment: "Yorum", user: "Kullanıcı", list: "Liste" };

/** Bekleyen raporları listeler; "Reddet" ve "İçeriği kaldır" düğmeleriyle tek tıkla karar verilir. */
export function ReportQueue() {
  const isClient = useIsClient();
  const [items, setItems] = useState<ReportItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function fetchReports(): Promise<ReportItem[]> {
    const response = await fetch("/api/admin/reports?status=pending", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = (await response.json()) as { reports: ReportItem[] };
    return data.reports;
  }

  useEffect(() => {
    let alive = true;
    fetchReports()
      .then((rows) => {
        if (alive) setItems(rows);
      })
      .catch(() => {
        if (alive) setError("Raporlar yüklenemedi.");
      });
    return () => {
      alive = false;
    };
  }, []);

  async function resolve(id: string, action: "dismiss" | "remove_content") {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/reports/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error();
      setItems((current) => current?.filter((item) => item.id !== id) ?? current);
    } catch {
      setError("İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <p className="text-sm text-destructive">{error}</p>;
  if (items === null) return <div className="h-40 animate-pulse rounded-card bg-muted" role="status" aria-label="Raporlar yükleniyor" />;
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Bekleyen rapor yok.</p>;

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-card border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {TARGET_LABELS[item.targetType]} · {REPORT_REASON_LABELS[item.reason]}
              </span>
              <span className="text-xs text-muted-foreground">{isClient ? relativeTimeTr(item.createdAt) : ""}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Bildiren: @{item.reporterUsername ?? "bilinmiyor"}</p>
            {item.note ? <p className="mt-1 text-sm">{item.note}</p> : null}
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {item.targetType} #{item.targetId}
            </p>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void resolve(item.id, "dismiss")}
                disabled={busyId === item.id}
                className="h-9 flex-1 rounded-control bg-muted text-sm font-semibold disabled:opacity-50"
              >
                Reddet
              </button>
              <button
                type="button"
                onClick={() => void resolve(item.id, "remove_content")}
                disabled={busyId === item.id}
                className="h-9 flex-1 rounded-control bg-destructive text-sm font-semibold text-white disabled:opacity-50"
              >
                İçeriği kaldır
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
