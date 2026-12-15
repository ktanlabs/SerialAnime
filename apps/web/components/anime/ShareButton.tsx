"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, MessagesSquare, Share2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";

interface ShareButtonProps {
  /** Paylaşım başlığı (anime adı). */
  title: string;
  /** Site içi yol; tam adres tarayıcıda kurulur. */
  path: string;
  className?: string;
  /** Yalnızca ikon: künye eylem satırında metinli kapsüllerin yanında. */
  compact?: boolean;
}

/**
 * Paylaş: destekleyen cihazda sistem paylaşım sayfası, aksi hâlde adres panoya kopyalanır.
 * Yanında "Topluluk" düğmesi gönderiyi başlık + bağlantı metniyle önceden doldurulmuş
 * olarak topluluk akışına taşır (`/topluluk?paylas=…`).
 *
 * Kopyalama geri bildirimi düğmenin kendi metninde verilir (iki saniye); böylece
 * yayın platformu vitrininde ayrı bir bildirim katmanı açılmaz.
 */
export function ShareButton({ title, path, className, compact = false }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  const baseClass = cn(
    "press inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control border bg-secondary text-[0.8125rem] font-semibold text-foreground transition-colors hover:bg-accent",
    compact ? "w-10 px-0" : "px-4",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  );

  async function share() {
    const url = new URL(path, window.location.origin).toString();

    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Paylaşım iptal edildi: kopyalamaya düş.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.show({
        tone: "danger",
        title: "Bağlantı kopyalanamadı",
        description: "Adres çubuğundaki adresi elle paylaşabilirsin.",
      });
    }
  }

  const communityText =
    typeof window !== "undefined"
      ? `${title} — ${new URL(path, window.location.origin).toString()}`
      : title;

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={() => void share()}
        aria-label={compact ? (copied ? "Bağlantı kopyalandı" : "Paylaş") : undefined}
        className={baseClass}
      >
        {copied ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Share2 className="size-4" aria-hidden="true" />
        )}
        {compact ? null : copied ? "Kopyalandı" : "Paylaş"}
      </button>
      <Link
        href={`/topluluk?paylas=${encodeURIComponent(communityText)}`}
        aria-label={compact ? "Toplulukta paylaş" : undefined}
        title="Toplulukta paylaş"
        className={baseClass}
      >
        <MessagesSquare className="size-4" aria-hidden="true" />
        {compact ? null : "Topluluk"}
      </Link>
    </div>
  );
}
