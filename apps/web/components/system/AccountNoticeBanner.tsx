"use client";

import { useState } from "react";
import { Ban, MessageSquareOff, X } from "lucide-react";
import { useAccountStatus } from "@/components/system/AccountStatusProvider";
import { LocalTime } from "@/components/calendar/LocalTime";

const STORAGE_KEY = "serialanime_dismissed_account_notice";

function Expiry({ iso }: { iso: string | null }) {
  if (!iso) return <>Süre: süresiz</>;
  return (
    <>
      Bitiş: <LocalTime iso={iso} mode="datetime" />
    </>
  );
}

/**
 * Ban ve sohbet banı bildirimi. Sayfa akışında, üst çubuğun hemen altında durur; başka
 * katmanların üstüne binmez. Kullanıcı kapatınca aynı yaptırım için bir daha gösterilmez.
 */
export function AccountNoticeBanner() {
  const status = useAccountStatus();
  const noticeKey = !status.signedIn
    ? null
    : status.banned
      ? `ban:${status.sanctionId ?? ""}:${status.reason ?? ""}:${status.expiresAt ?? ""}`
      : status.chatBanned
        ? `chat:${status.chatBanReason ?? ""}:${status.chatBanExpiresAt ?? ""}`
        : null;
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  if (!status.signedIn || !noticeKey || dismissedKey === noticeKey) return null;

  function dismiss() {
    if (!noticeKey) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, noticeKey);
    } catch {
      /* depolama kapalıysa yalnızca bu görünümde gizlenir */
    }
    setDismissedKey(noticeKey);
  }

  const banned = status.banned;
  const tone = banned
    ? "border-destructive/25 bg-destructive/[0.07]"
    : "border-amber-500/25 bg-amber-500/[0.08]";
  const iconTone = banned
    ? "bg-destructive/12 text-destructive"
    : "bg-amber-500/15 text-amber-600 dark:text-amber-400";

  return (
    <div className="flex justify-center px-2 pt-2 sm:px-3">
      <div
        role="status"
        className={`flex w-full max-w-5xl items-start gap-2.5 rounded-2xl border px-3 py-2.5 shadow-surface backdrop-blur-xl sm:items-center sm:gap-3 sm:px-4 ${tone}`}
      >
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-xl ${iconTone}`}
        >
          {banned ? <Ban className="size-4" /> : <MessageSquareOff className="size-4" />}
        </span>
        <div className="min-w-0 flex-1 text-[0.8rem] leading-relaxed sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-foreground">
              {banned ? "Hesabın yasaklandı." : "Sohbet banın var."}
            </span>
            <span className="text-muted-foreground">
              Gerekçe: {banned ? status.reason?.trim() || "Belirtilmedi" : status.chatBanReason?.trim() || "Belirtilmedi"}.
            </span>
            <span className="text-muted-foreground">
              <Expiry iso={banned ? status.expiresAt : status.chatBanExpiresAt} />.
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {banned
              ? "Siteyi gezebilirsin; paylaşım, yorum, beğeni, mesaj, liste ve oda işlemleri kapalıdır."
              : "Mesaj, yorum ve topluluk paylaşımı kapalı; sitenin diğer bölümlerini kullanabilirsin."}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Uyarıyı kapat"
          title="Kapat"
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
