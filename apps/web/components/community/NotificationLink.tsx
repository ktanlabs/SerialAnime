"use client";

import Link from "next/link";
import type { ReactNode } from "react";

interface NotificationLinkProps {
  href: string;
  /** Gönderi bildirimlerinde hedef kimliği; yoksa (takip vb.) okundu işaretlenmez. */
  targetId: string | null;
  className?: string;
  /** Gezinme öncesi ek eylem (ör. bildirim panelini kapatmak). */
  onNavigate?: () => void;
  children: ReactNode;
}

/**
 * Bildirim satırı.
 *
 * Tıklama, gönderiyi açarken yalnızca o gönderiye ait bildirimleri okundu sayar; diğer
 * satırlar okunmamış kalır. İstek `keepalive` ile gezinmeyle birlikte gider, dönüşte
 * sunucu listesi okunmuş satırı gösterir.
 */
export function NotificationLink({ href, targetId, className, onNavigate, children }: NotificationLinkProps) {
  function handleClick() {
    if (targetId) {
      void fetch("/api/notifications/read", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetId }),
        keepalive: true,
      }).catch(() => undefined);
    }
    onNavigate?.();
  }

  return (
    <Link href={href} className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}
