"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";

interface ShareButtonProps {
  /** Paylaşım başlığı (anime adı). */
  title: string;
  /** Site içi yol; tam adres tarayıcıda kurulur. */
  path: string;
  className?: string;
}

/**
 * Paylaş: destekleyen cihazda sistem paylaşım sayfası, aksi hâlde adres panoya kopyalanır.
 *
 * Kopyalama geri bildirimi düğmenin kendi metninde verilir (iki saniye); böylece
 * yayın platformu vitrininde ayrı bir bildirim katmanı açılmaz.
 */
export function ShareButton({ title, path, className }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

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

  return (
    <button
      type="button"
      onClick={() => void share()}
      className={cn(
        "press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-[0.9rem] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        className,
      )}
    >
      {copied ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Share2 className="size-4" aria-hidden="true" />
      )}
      {copied ? "Kopyalandı" : "Paylaş"}
    </button>
  );
}
