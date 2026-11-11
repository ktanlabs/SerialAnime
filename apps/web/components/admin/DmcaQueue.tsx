"use client";

import { useEffect, useState } from "react";
import { relativeTimeTr } from "@serialanime/shared";
import { useIsClient } from "@/lib/core/use-is-client";

interface DmcaItem {
  id: number;
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  createdAt: string;
}

type Resolution = "accepted" | "rejected" | "counter_noticed";

export function DmcaQueue() {
  const isClient = useIsClient();
  const [items, setItems] = useState<DmcaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/dmca?status=pending", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ requests: DmcaItem[] }>) : Promise.reject()))
      .then((data) => setItems(data.requests))
      .catch(() => setError("DMCA talepleri yüklenemedi."));
  }, []);

  async function resolve(id: number, status: Resolution) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/dmca/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error();
      if (status === "accepted") {
        const data = (await response.json().catch(() => ({}))) as { disabledSources?: number };
        setNotice(
          data.disabledSources
            ? `Kabul edildi: ${data.disabledSources} video kaynağı otomatik kapatıldı.`
            : "Kabul edildi. Talepteki adreslerle eşleşen kaynak bulunamadı; içeriği Video kaynakları bölümünden elle kapat.",
        );
      }
      setItems((current) => current?.filter((item) => item.id !== id) ?? current);
    } catch {
      setError("İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <p className="text-sm text-danger">{error}</p>;
  if (items === null) return <div className="h-24 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Talepler yükleniyor" />;
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        {notice ? (
          <p role="status" className="text-sm text-success">
            {notice}
          </p>
        ) : null}
        <p className="text-sm text-muted">Bekleyen DMCA talebi yok.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-success">
          {notice}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-card border border-line bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{item.complainantName}</span>
              <span className="text-xs text-muted">{isClient ? relativeTimeTr(item.createdAt) : ""}</span>
            </div>
            <p className="text-xs text-muted">{item.complainantEmail}</p>
            <p className="mt-2 font-semibold">Eser</p>
            <p className="whitespace-pre-line break-words">{item.copyrightedWork}</p>
            <p className="mt-2 font-semibold">İhlal edildiği iddia edilen yer</p>
            <p className="whitespace-pre-line break-all">{item.infringingLocation}</p>

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "accepted")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-full bg-danger text-xs font-semibold text-white disabled:opacity-50">
                Kabul et
              </button>
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "rejected")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-full bg-surface-2 text-xs font-semibold disabled:opacity-50">
                Reddet
              </button>
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "counter_noticed")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-full bg-surface-2 text-xs font-semibold disabled:opacity-50">
                Karşı bildirim
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
