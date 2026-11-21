"use client";

import { useCallback, useEffect, useState } from "react";
import { relativeTimeTr } from "@serialanime/shared";
import { STREAM_BLOCK_CHANGE_EVENT } from "@/lib/moderation/stream-block-events";
import { useIsClient } from "@/lib/core/use-is-client";

async function fetchBlocks(): Promise<BlockItem[]> {
  const response = await fetch("/api/admin/stream-blocks", { cache: "no-store" });
  if (!response.ok) throw new Error();
  const data = (await response.json()) as { blocks: BlockItem[] };
  return data.blocks;
}

interface BlockItem {
  blockId: number;
  animeId: number;
  animeTitle: string;
  animeSlug: string;
  episodeNumber: number | null;
  reason: string;
  dmcaRequestId: number | null;
  dmcaStatus: string | null;
  createdAt: string;
}

/**
 * Hak sahibi talebiyle oynatması kapatılan bölümler.
 *
 * Engel kaldırılınca kayıt silinir (denetim günlüğünde iz kalır) ve oynatma bir sonraki istekte
 * yeniden çözülür. Liste bu yüzden başarılı kaldırmadan sonra sunucudan tazelenir.
 */
export function StreamBlockList() {
  const isClient = useIsClient();
  const [items, setItems] = useState<BlockItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await fetchBlocks());
    } catch {
      setError("Engellenen içerikler yüklenemedi.");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetchBlocks()
      .then((rows) => {
        if (alive) setItems(rows);
      })
      .catch(() => {
        if (alive) setError("Engellenen içerikler yüklenemedi.");
      });
    return () => {
      alive = false;
    };
  }, []);

  // DMCA kuyruğundan kabul ya da karşı bildirim yapıldığında liste kendiliğinden tazelenir.
  useEffect(() => {
    const yenile = () => void load();
    window.addEventListener(STREAM_BLOCK_CHANGE_EVENT, yenile);
    return () => window.removeEventListener(STREAM_BLOCK_CHANGE_EVENT, yenile);
  }, [load]);

  async function unblock(item: BlockItem) {
    setBusyId(item.blockId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/stream-blocks/${item.blockId}/unblock`, { method: "POST" });
      if (!response.ok) throw new Error();
      setItems((current) => current?.filter((row) => row.blockId !== item.blockId) ?? current);
      setNotice(
        `${item.animeTitle}${item.episodeNumber === null ? " (tüm bölümler)" : ` ${item.episodeNumber}. bölüm`} engeli kaldırıldı. Oynatma bir sonraki istekte yeniden çözülür.`,
      );
    } catch {
      setError("Engel kaldırılamadı. Tekrar dene.");
      void load();
    } finally {
      setBusyId(null);
    }
  }

  if (error && items === null) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (items === null) {
    return <div className="h-16 animate-pulse rounded-card bg-muted" role="status" aria-label="Engellenen içerikler yükleniyor" />;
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

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Hak sahibi talebiyle engellenen içerik yok.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.blockId} className="rounded-card border border-border bg-card p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a href={`/anime/${item.animeSlug}`} className="min-w-0 font-semibold underline-offset-2 hover:underline">
                  {item.animeTitle}
                </a>
                <span className="text-xs text-muted-foreground">{isClient ? relativeTimeTr(item.createdAt) : ""}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.episodeNumber === null ? (
                  "Tüm bölümler"
                ) : (
                  <a href={`/anime/${item.animeSlug}/bolum/${item.episodeNumber}`} className="underline-offset-2 hover:underline">
                    {item.episodeNumber}. bölüm
                  </a>
                )}
                {" · "}
                {item.reason}
                {item.dmcaRequestId ? ` (talep #${item.dmcaRequestId})` : ""}
              </p>
              <button
                type="button"
                disabled={busyId === item.blockId}
                onClick={() => void unblock(item)}
                className="mt-2.5 h-9 w-full rounded-lg border border-border bg-card text-xs font-semibold transition-colors hover:bg-muted disabled:opacity-50 sm:w-auto sm:px-4"
              >
                Engeli kaldır
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
