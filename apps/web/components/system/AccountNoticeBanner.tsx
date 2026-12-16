"use client";

import { Ban, MessageSquareOff } from "lucide-react";
import { useAccountStatus } from "@/components/system/AccountStatusProvider";
import { LocalTime } from "@/components/calendar/LocalTime";

function Expiry({ iso }: { iso: string | null }) {
  if (!iso) return <>Süre: süresiz</>;
  return (
    <>
      Bitiş: <LocalTime iso={iso} mode="datetime" />
    </>
  );
}

/**
 * Ban ve sohbet banı bilgilendirme şeridi. Banlı kullanıcı siteyi gezmeye devam eder;
 * şerit, neden ve bitiş tarihini gösterir, etkileşimlerin kilitli olduğunu hatırlatır.
 */
export function AccountNoticeBanner() {
  const status = useAccountStatus();
  if (!status.signedIn) return null;

  if (status.banned) {
    return (
      <div
        role="status"
        className="border-b border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Ban className="size-4 shrink-0" aria-hidden="true" />
            Hesabın yasaklandı.
          </span>
          <span className="min-w-0 text-foreground/85">
            Gerekçe: {status.reason?.trim() || "Belirtilmedi"}.
          </span>
          <span className="text-foreground/85">
            <Expiry iso={status.expiresAt} />.
          </span>
          <span className="text-xs text-muted-foreground">
            Siteyi gezebilirsin; paylaşım, yorum, beğeni, mesaj, liste ve oda işlemleri kapalıdır.
          </span>
        </div>
      </div>
    );
  }

  if (status.chatBanned) {
    return (
      <div
        role="status"
        className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <MessageSquareOff className="size-4 shrink-0" aria-hidden="true" />
            Sohbet banın var.
          </span>
          <span className="min-w-0 text-foreground/85">
            Gerekçe: {status.chatBanReason?.trim() || "Belirtilmedi"}.
          </span>
          <span className="text-foreground/85">
            <Expiry iso={status.chatBanExpiresAt} />.
          </span>
          <span className="text-xs text-muted-foreground">
            Mesaj, yorum ve topluluk paylaşımı kapalı; sitenin diğer bölümlerini kullanabilirsin.
          </span>
        </div>
      </div>
    );
  }

  return null;
}
