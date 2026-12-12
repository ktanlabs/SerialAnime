"use client";

import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

const IMPORT_ERRORS: Record<string, string> = {
  not_linked: "MyAnimeList hesabın bağlı değil.",
  reauth_required: "MyAnimeList oturumunun süresi dolmuş. Bağlantıyı kaldırıp yeniden bağla.",
  too_soon: "Kısa süre önce içe aktardın. 10 dakika sonra tekrar dene.",
  mal_unavailable: "MyAnimeList şu an yanıt vermiyor. Biraz sonra tekrar dene.",
};

interface MalConnectionProps {
  initialLink: { malUsername: string } | null;
}

export function MalConnection({ initialLink }: MalConnectionProps) {
  const [link, setLink] = useState(initialLink);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function importList() {
    setImporting(true);
    setImportMessage(null);
    try {
      const response = await fetch("/api/integrations/mal/import", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        imported?: number;
        alreadyInLibrary?: number;
        notInCatalog?: number;
        incomplete?: boolean;
      };
      if (!response.ok) {
        setImportMessage({ tone: "danger", text: (data.error && IMPORT_ERRORS[data.error]) || "İçe aktarılamadı. Tekrar dene." });
        return;
      }
      const parts = [`${data.imported ?? 0} anime kütüphanene eklendi.`];
      if (data.alreadyInLibrary) parts.push(`${data.alreadyInLibrary} tanesi zaten kütüphanendeydi (değiştirilmedi).`);
      if (data.notInCatalog) parts.push(`${data.notInCatalog} anime katalogda bulunamadı.`);
      if (data.incomplete) parts.push("Liste tamamlanamadı; 10 dakika sonra tekrar çalıştırırsan kalanlar eklenir.");
      setImportMessage({ tone: "success", text: parts.join(" ") });
    } catch {
      setImportMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setImporting(false);
    }
  }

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
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-sm">
            Bağlı hesap: <span className="font-semibold">{link.malUsername}</span>
          </p>
          <button
            type="button"
            onClick={() => void disconnect()}
            disabled={disconnecting}
            className="h-9 rounded-control bg-muted px-4 text-sm font-semibold disabled:opacity-60"
          >
            {disconnecting ? "…" : "Bağlantıyı kaldır"}
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void importList()}
            disabled={importing}
            className={cn(buttonVariants({ size: "default" }), "self-start text-sm disabled:opacity-60")}
          >
            {importing ? "İçe aktarılıyor… (bir dakika sürebilir)" : "Listemi içe aktar"}
          </button>
          <p className="text-xs text-muted-foreground">Kütüphanende zaten olan kayıtlar değişmez; yalnızca eksikler eklenir.</p>
          {importMessage ? (
            <p role={importMessage.tone === "danger" ? "alert" : "status"} className={`text-sm ${importMessage.tone === "danger" ? "text-destructive" : "text-success"}`}>
              {importMessage.text}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-muted-foreground">Puanlarını ve listeni MyAnimeList ile bağla.</p>
      <form action="/api/integrations/mal/start" method="get" className="mt-3">
        <button type="submit" className="inline-flex h-10 items-center rounded-control bg-muted px-5 text-sm font-semibold">
          MyAnimeList&apos;i Bağla
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
