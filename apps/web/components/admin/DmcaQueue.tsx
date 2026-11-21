"use client";

import { useEffect, useState } from "react";
import { relativeTimeTr } from "@serialanime/shared";
import { STREAM_BLOCK_CHANGE_EVENT } from "@/lib/moderation/stream-block-events";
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
type QueueStatus = "pending" | "accepted" | "counter_noticed";

/**
 * Sekmeler talebin DURUMUNU gösterir. Karşı bildirim ancak kabul edilmiş bir talebe uygulanabilir;
 * bu yüzden kabul edilenler ayrı sekmede listelenir ve oradan "karşı bildirimi kabul et" ile
 * oynatma engelleri kaldırılır.
 */
const TABS: readonly { status: QueueStatus; label: string }[] = [
  { status: "pending", label: "Bekleyen" },
  { status: "accepted", label: "Kabul edilen" },
  { status: "counter_noticed", label: "Karşı bildirim" },
];

async function fetchRequests(status: QueueStatus): Promise<DmcaItem[]> {
  const response = await fetch(`/api/admin/dmca?status=${status}`, { cache: "no-store" });
  if (!response.ok) throw new Error();
  const data = (await response.json()) as { requests: DmcaItem[] };
  return data.requests;
}

export function DmcaQueue() {
  const isClient = useIsClient();
  const [status, setStatus] = useState<QueueStatus>("pending");
  const [items, setItems] = useState<DmcaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchRequests(status)
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch(() => {
        if (active) setError("DMCA talepleri yüklenemedi.");
      });
    return () => {
      active = false;
    };
  }, [status]);

  function changeTab(next: QueueStatus) {
    if (next === status) return;
    setItems(null);
    setError(null);
    setNotice(null);
    setConfirmRemoveId(null);
    setStatus(next);
  }

  async function resolve(id: number, resolution: Resolution, removeAnime = false) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    setConfirmRemoveId(null);
    try {
      const response = await fetch(`/api/admin/dmca/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: resolution, removeAnime }),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json().catch(() => ({}))) as {
        disabledSources?: number;
        blockedStreams?: number;
        removedAnime?: number;
        restoredSources?: number;
        unblockedStreams?: number;
      };

      if (resolution === "accepted") {
        const parts: string[] = [];
        if (data.blockedStreams) {
          // Oynatma bu kayıtla durur; video_sources işaretlemesi tek başına oynatıcıyı etkilemiyordu.
          parts.push(`${data.blockedStreams} bölüm/animede oynatma engellendi`);
        }
        if (data.disabledSources) parts.push(`${data.disabledSources} video kaynağı kapatıldı`);
        if (data.removedAnime) parts.push(`${data.removedAnime} anime katalogdan kaldırıldı`);
        setNotice(
          parts.length > 0
            ? `Kabul edildi: ${parts.join(", ")}. Oynatma istekleri 451 ile reddediliyor.`
            : "Kabul edildi. Talepteki adreslerle eşleşen içerik bulunamadı; engellenecek bölümü Engellenen içerikler listesinden elle yönetebilirsin.",
        );
      } else if (resolution === "rejected") {
        setNotice("Talep reddedildi. İçerikte herhangi bir değişiklik yapılmadı.");
      } else if (data.unblockedStreams) {
        const parts = [`${data.unblockedStreams} oynatma engeli kaldırıldı`];
        if (data.restoredSources) parts.push(`${data.restoredSources} video kaynağı yeniden açıldı`);
        setNotice(`Karşı bildirim kabul edildi: ${parts.join(", ")}. Oynatma bir sonraki istekte yeniden çözülür.`);
      } else {
        setNotice("Karşı bildirim kabul edildi. Bu talebe bağlı etkin oynatma engeli yoktu.");
      }

      setItems((current) => current?.filter((item) => item.id !== id) ?? current);
      // Engel yazıldı ya da kaldırıldı: "Engellenen içerikler" listesi kendini tazelesin.
      if (resolution === "accepted" || resolution === "counter_noticed") {
        window.dispatchEvent(new Event(STREAM_BLOCK_CHANGE_EVENT));
      }
    } catch {
      setError("İşlem tamamlanamadı. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  const tabs = (
    <div role="group" aria-label="DMCA taleplerini duruma göre süz" className="flex flex-wrap gap-2">
      {TABS.map((tab) => (
        <button
          key={tab.status}
          type="button"
          aria-pressed={status === tab.status}
          onClick={() => changeTab(tab.status)}
          className={
            status === tab.status
              ? "h-8 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground"
              : "h-8 rounded-full border border-border bg-card px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
          }
        >
          {tab.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {tabs}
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

      {items === null ? (
        error ? null : <div className="h-24 animate-pulse rounded-card bg-muted" role="status" aria-label="Talepler yükleniyor" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {status === "pending"
            ? "Bekleyen DMCA talebi yok."
            : status === "accepted"
              ? "Kabul edilmiş DMCA talebi yok."
              : "Karşı bildirim almış DMCA talebi yok."}
        </p>
      ) : (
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

              {status === "pending" ? (
                confirmRemoveId === item.id ? (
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
                )
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                {status === "pending" ? (
                  <>
                    <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "accepted")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-destructive text-xs font-semibold text-white disabled:opacity-50">
                      Kabul et
                    </button>
                    <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "rejected")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-muted text-xs font-semibold disabled:opacity-50">
                      Reddet
                    </button>
                    <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item.id, "counter_noticed")} className="h-9 min-w-0 flex-1 basis-[7rem] rounded-lg bg-muted text-xs font-semibold disabled:opacity-50">
                      Karşı bildirim
                    </button>
                  </>
                ) : status === "accepted" ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void resolve(item.id, "counter_noticed")}
                    className="h-9 min-w-0 flex-1 basis-[9rem] rounded-lg bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    Karşı bildirimi kabul et (engeli kaldır)
                  </button>
                ) : (
                  <p className="text-xs text-muted-foreground">Engel kaldırıldı; kayıt denetim günlüğünde duruyor.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
