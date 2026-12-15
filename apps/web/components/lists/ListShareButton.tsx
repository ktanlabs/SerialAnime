"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, MessagesSquare, Share2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface ListShareButtonProps {
  /** Liste adı: sistem paylaşım sayfasının başlığı. */
  name: string;
  /** Site içi yol; tam adres tarayıcıda kurulur. */
  path: string;
  /** Özel listede bağlantıyı yalnızca sahibi açabilir; düğme bunu açıkça söyler. */
  private: boolean;
}

/**
 * Listeyi paylaş: destekleyen cihazda sistem paylaşım sayfası, aksi hâlde bağlantı panoya kopyalanır.
 *
 * Özel listede bağlantı yine kopyalanır ama "yalnızca sen açabilirsin" uyarısı verilir —
 * paylaşılan bir adresin karşı tarafta 404 vermesi sürpriz olmasın.
 */
export function ListShareButton({ name, path, private: isPrivate }: ListShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function share() {
    const url = new URL(path, window.location.origin).toString();

    if (navigator.share && !isPrivate) {
      try {
        await navigator.share({ title: name, url });
        return;
      } catch {
        // Paylaşım iptal edildi: kopyalamaya düş.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.show({
        tone: "success",
        title: "Bağlantı kopyalandı",
        description: isPrivate
          ? "Bu liste özel: bağlantıyı yalnızca sen açabilirsin. Paylaşmak için Liste ayarları’ndan herkese aç."
          : name,
      });
    } catch {
      toast.show({
        tone: "danger",
        title: "Bağlantı kopyalanamadı",
        description: "Adres çubuğundaki adresi elle paylaşabilirsin.",
      });
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => void share()}
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "h-9 px-3 text-sm")}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Share2 className="size-3.5" aria-hidden="true" />
        )}
        {copied ? "Kopyalandı" : "Paylaş"}
      </button>
      {isPrivate ? null : (
        <Link
          href={`/topluluk?paylas=${encodeURIComponent(
            typeof window !== "undefined" ? `${name} — ${new URL(path, window.location.origin).toString()}` : name,
          )}`}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "h-9 px-3 text-sm")}
        >
          <MessagesSquare className="size-3.5" aria-hidden="true" />
          Topluluk
        </Link>
      )}
    </div>
  );
}
