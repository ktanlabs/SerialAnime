"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, MessageSquare, Plus, Share2 } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface EpisodeActionsProps {
  animeId: number;
  title: string;
  /** Paylaşılacak sayfa yolu. */
  path: string;
  prevHref: string | null;
  nextHref: string | null;
}

/**
 * Bölüm eylem satırı — fotoğraftaki kapsül düzeni.
 *
 * Odayı paylaş, yorumlara atla, bağlantıyı kopyala, listeye ekle ve komşu
 * bölümlere geç. Tek satır; dar ekranda yatay kayar, ekrandan taşmaz.
 */
const PILL =
  "press inline-flex h-9 items-center justify-center gap-1.5 rounded-control bg-secondary px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent";

const ICON_PILL = cn(PILL, "w-9 px-0");

export function EpisodeActions({ animeId, title, path, prevHref, nextHref }: EpisodeActionsProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function url() {
    return new URL(path, window.location.origin).toString();
  }

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: url() });
        return;
      } catch {
        // Paylaşım iptal edildi: kopyalamaya düş.
      }
    }
    await copy();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Pano izni yoksa sessizce geç.
    }
  }

  async function toggleSaved() {
    if (pending) return;
    setPending(true);
    const next = !saved;
    const response = await fetch(`/api/library/${animeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved: next }),
    }).catch(() => null);
    setPending(false);
    if (!response) return;
    if (response.status === 401) {
      router.push("/giris");
      return;
    }
    if (response.ok) {
      setSaved(next);
      router.refresh();
    }
  }

  return (
    <div className="flex items-stretch gap-1.5 pb-1">
      <button type="button" onClick={() => void share()} className={cn(PILL, "min-w-0 flex-1")}>
        <Share2 className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Odayı Paylaş</span>
      </button>

      <Link href="#yorumlar" className={cn(PILL, "min-w-0 flex-1")}>
        <MessageSquare className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Yorumlar</span>
      </Link>

      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"}
        className={cn(ICON_PILL, "max-sm:hidden")}
      >
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      </button>

      <button
        type="button"
        onClick={() => void toggleSaved()}
        aria-pressed={saved}
        aria-label={saved ? "Listeden çıkar" : "Listeye ekle"}
        className="press grid size-9 shrink-0 place-items-center rounded-control bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {saved ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
      </button>

      {prevHref ? (
        <Link href={prevHref} aria-label="Önceki bölüm" className={ICON_PILL}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
      {nextHref ? (
        <Link href={nextHref} aria-label="Sonraki bölüm" className={ICON_PILL}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
