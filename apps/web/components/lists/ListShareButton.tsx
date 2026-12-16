"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { ShareDialog } from "@/components/share/ShareDialog";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface ListShareButtonProps {
  /** Liste adı: paylaşım penceresinin başlığı. */
  name: string;
  /** Site içi yol; tam adres tarayıcıda kurulur. */
  path: string;
  /** Özel listede bağlantıyı yalnızca sahibi açabilir; pencere bunu açıkça söyler. */
  private: boolean;
}

/**
 * Listeyi yeni paylaşım penceresiyle paylaş: bağlantı kopyalama, mesajla gönderme ve
 * toplulukta paylaşma tek pencerede toplanır. Ayrı "Topluluk" düğmesi yoktur.
 */
export function ListShareButton({ name, path, private: isPrivate }: ListShareButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "h-9 px-3 text-sm")}
      >
        <Share2 className="size-3.5" aria-hidden="true" />
        Paylaş
      </button>
      <ShareDialog
        open={open}
        onOpenChange={setOpen}
        title={isPrivate ? `${name} (özel liste)` : name}
        path={path}
        text={isPrivate ? `${name} — özel liste (bağlantıyı yalnızca sahibi açabilir)` : name}
      />
    </>
  );
}
