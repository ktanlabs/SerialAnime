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
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/admin/dmca?status=pending", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ requests: DmcaItem[] }>) : Promise.reject()))
      .then((data) => setItems(data.requests))
      .catch(() => setError("DMCA talepleri yüklenemedi."));
  }, []);

  async function resolve(id: number, status: Resolution, removeAnime = false) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    setConfirmRemoveId(null);
    try {
      const response = await fetch(`/api/admin/dmca/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, removeAnime }),
      });
      if (!response.ok) throw new Error();
      if (status === "accepted") {
        const data = (await response.json().catch(() => ({}))) as {
          disabledSources?: number;
          blockedStreams?: number;
          removedAnime?: number;
        };
        const parts: string[] = [];
        if (data.blockedStreams) {
          // Oynatma bu kayıtla durur; video_sources işaretlemesi tek başına oynatıcıyı etkilemiyordu.
          parts.push(`${data.blockedStreams} bölüm/animede oynatma engellendi`);
        }
        if (data.disabledSources) parts.push(`${data.disabledSources} video kaynağı kapatıldı`);
        if (data.removedAnime) parts.push(`${data.removedAnime} anime katalogdan kaldırıldı`);
        setNotice(
          parts.length > 0
            ? `Kabul edildi: ${parts.join(", ")} Oynatma istekleri 451 ile reddediliyor.`
            : "Kabul edildi. Talepteki adreslerle eşleşen içerik bulunamadı; engellenecek bölümü elle seçmen gerekebilir.",
        );
      }
      setItems((current) => current?.filter((item) => item.id !== id) ?? current);
    } catch {
      setError("İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <p className="text-sm text-destructive">{error}</p>;
  if (items === null) return <div className="h-24 animate-pulse rounded-card bg-muted" role="status" aria-label="Talepler yükleniyor" />;
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        {notice ? (
          <p role="status" className="text-sm text-success">
            {notice}
          </p>
        ) : null}
        <p className="text-sm text-muted-foreground">Bekleyen DMCA talebi yok.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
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
          <li key={item.id} className="rounded-card border border-border bg-card p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{item.complainantName}</span>
              <span className="text-xs text-muted-foreground">{isClient ? relativeTimeTr(item.createdAt) : ""}</span>
            </div>
            <p className="text-xs text-muted-foreground">{item.complainantEmail}</p>
            <p className="mt-2 font-semibold">Eser</p>
            <p className="whitespace-pre-line break-words">{item.copyrightedWork}</p>
            <p className="mt-2 font-semibold">İhlal edildiği iddia edilen yer</p>
            <p className="whitespace-pre-line break-all">{item.infringingLocation}</p>

            {confirmRemoveId === item.id ? (
              <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3">
                <p className="text-xs font-semibold text-destructive">Anime katalogdan kalıcı olarak silinecek</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Talepteki anime adresleriyle eşleşen tüm animeler, bölümleri, yorumları ve kaynakları silinir. Bu işlem geri alınamaz.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void resolve(item.id, "accepted", true)}
                    className="h-9 flex-1 rounded-lg bg-destructive text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Evet, kaldır
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveId(null)}
                    className="h-9 flex-1 rounded-lg border border-border bg-card text-xs font-semibold"
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => setConfirmRemoveId(item.id)}
                className="mt-2 h-9 w-full rounded-lg border border-destructive/40 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                Animeyi sistemden kaldır
              </button>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "accepted")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-destructive text-xs font-semibold text-white disabled:opacity-50">
                Kabul et
              </button>
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "rejected")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-muted text-xs font-semibold disabled:opacity-50">
                Reddet
              </button>
              <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "counter_noticed")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-muted text-xs font-semibold disabled:opacity-50">
                Karşı bildirim
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
