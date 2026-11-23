"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Bildirimleri yalnızca kullanıcı istediğinde okundu sayar.
 *
 * Sayfa açılışında otomatik işaretleme yok: "okunmamış" süzgeci ve akıştaki
 * sayacın anlamlı kalması için kayıtlar, kullanıcı temizleyene kadar okunmamış durur.
 */
export function MarkAllReadButton({ count }: { count: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function markRead() {
    startTransition(async () => {
      try {
        await fetch("/api/notifications/read", { method: "POST" });
      } catch {
        // İstek düşerse yenileme mevcut durumu gösterir; kullanıcı yeniden deneyebilir.
      }
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={markRead}
      disabled={pending || count === 0}
      className="shrink-0"
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <CheckCheck className="size-3.5" aria-hidden="true" />
      )}
      {pending ? "İşaretleniyor…" : "Tümünü okundu işaretle"}
    </Button>
  );
}
