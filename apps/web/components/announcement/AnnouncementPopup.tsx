"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Megaphone, X } from "lucide-react";
import { fetchSharedJson, invalidateSharedJson } from "@/lib/core/client-fetch";

interface Announcement {
  id: string;
  message: string;
  tone: "info" | "warning";
  linkHref: string | null;
  linkLabel: string | null;
  isFresh?: boolean;
}

/**
 * Yeni duyurular (son 3 gün) açılışta bir kez popup olarak gösterilir. Kapatma kaydı giriş
 * yapmış kullanıcıda VERİTABANINDA tutulur (cihazdan bağımsız, kalıcı); ziyaretçide cihazda.
 * Eski duyurular üstteki şeritte kalır.
 */
export function AnnouncementPopup() {
  const [item, setItem] = useState<Announcement | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSharedJson<{ announcement?: Announcement | null; dismissed?: boolean }>("/api/announcement", 60_000)
      .then((data) => {
        const announcement = data?.announcement;
        if (!alive || !announcement?.isFresh) return;
        if (data?.dismissed) return;
        let dismissedLocally = false;
        try {
          dismissedLocally = window.localStorage.getItem(`serialanime.announcement.${announcement.id}`) === "1";
        } catch {
          // Depolama kapalıysa popup gösterilir.
        }
        if (!dismissedLocally) setItem(announcement);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const close = useCallback(() => {
    if (item) {
      // Cihazda da işaretlenir (ziyaretçi ve çevrimdışı durum için); giriş yapmış kullanıcıda
      // asıl kalıcı kayıt sunucudadır, bu yüzden kurulamazsa sorun değildir.
      try {
        window.localStorage.setItem(`serialanime.announcement.${item.id}`, "1");
      } catch {
        // Yoksay.
      }
      void fetch("/api/announcement/dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      })
        .then(() => invalidateSharedJson("/api/announcement"))
        .catch(() => undefined);
    }
    setItem(null);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, close]);

  if (!item) return null;

  const Icon = item.tone === "warning" ? AlertTriangle : Megaphone;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-popup-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="w-full max-w-md rounded-surface border border-border bg-card p-5 shadow-sm transition-all starting:translate-y-3 starting:opacity-0">
        <div className="flex items-start gap-3">
          <span
            className={
              item.tone === "warning"
                ? "grid size-10 shrink-0 place-items-center rounded-surface bg-destructive/12 text-destructive"
                : "grid size-10 shrink-0 place-items-center rounded-surface bg-accent-soft text-primary"
            }
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="announcement-popup-title" className="text-lg font-bold tracking-tight">
              Duyuru
            </h2>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90">{item.message}</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Duyuruyu kapat"
            className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          {item.linkHref && item.linkLabel ? (
            <Link
              href={item.linkHref}
              onClick={close}
              className="inline-flex h-10 items-center rounded-control border border-border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.linkLabel}
            </Link>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="accent-gradient inline-flex h-10 items-center rounded-control px-4 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
}
