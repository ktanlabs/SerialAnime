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

const PILL =
  "press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-[0.9375rem] font-semibold text-foreground transition-colors hover:bg-accent";

/**
 * Bölüm eylem satırı — fotoğraftaki kapsül düzeni.
 *
 * Odayı paylaş, yorumlara atla, bağlantıyı kopyala, listeye ekle ve komşu
 * bölümlere geç. Hepsi tek satırda; taşarsa yatay kayar.
 */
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
    <div className="rail -mx-(--page-gutter) gap-2 px-(--page-gutter) pb-1">
      <button type="button" onClick={() => void share()} className={PILL}>
        <Share2 className="size-4" aria-hidden="true" />
        Odayı Paylaş
      </button>

      <Link href="#yorumlar" className={PILL}>
        <MessageSquare className="size-4" aria-hidden="true" />
        Yorumlar
      </Link>

      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"}
        className={cn(PILL, "w-12 px-0")}
      >
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      </button>

      <button
        type="button"
        onClick={() => void toggleSaved()}
        aria-pressed={saved}
        aria-label={saved ? "Listeden çıkar" : "Listeye ekle"}
        className="press grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {saved ? <Check className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {prevHref ? (
          <Link href={prevHref} aria-label="Önceki bölüm" className={cn(PILL, "w-12 px-0")}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
        {nextHref ? (
          <Link href={nextHref} aria-label="Sonraki bölüm" className={cn(PILL, "w-12 px-0")}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
