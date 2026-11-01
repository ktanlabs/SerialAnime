"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/core/cn";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Erişilebilir başlık (görsel olarak gizlenebilir). */
  title: string;
  hideTitle?: boolean;
  /** Konumlandırma + animasyon sınıfları (`sheet-up`, `sheet-side`, `fade-scale`...). */
  contentClassName: string;
  overlayClassName?: string;
  /** `false` ise Esc ve dışarı tıklama ile kapanmaz (ör. zorunlu güncelleme). */
  dismissible?: boolean;
  children: ReactNode;
}

/**
 * Radix Dialog üstünde ince bir sarmalayıcı: odak tuzağı, Esc, `aria-modal`,
 * kaydırma kilidi ve odağın geri dönüşü Radix'ten gelir.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  hideTitle = false,
  contentClassName,
  overlayClassName,
  dismissible = true,
  children,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn("overlay fixed inset-0 z-50 bg-[var(--overlay)]", overlayClassName)}
        />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn("fixed z-50 outline-none", contentClassName)}
          onEscapeKeyDown={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (!dismissible) event.preventDefault();
          }}
        >
          <Dialog.Title className={hideTitle ? "sr-only" : "text-lg font-semibold"}>
            {title}
          </Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const SheetClose = Dialog.Close;
