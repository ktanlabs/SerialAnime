"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { fetchSharedJson } from "@/lib/core/client-fetch";

interface Announcement {
  id: string;
  message: string;
  tone: "info" | "warning";
  linkHref: string | null;
  linkLabel: string | null;
  isFresh?: boolean;
}

const STORAGE_KEY = "serialanime_dismissed_announcement";

/** Site genelindeki duyuru çubuğu. Uç nokta kısa süre önbelleğe alınır; kapatılan duyuru bu cihazda bir daha gösterilmez. */
export function AnnouncementBanner() {
  const [item, setItem] = useState<Announcement | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSharedJson<{ announcement?: Announcement | null }>("/api/announcement", 60_000)
      .then((data) => {
        const announcement = data?.announcement;
        // Yeni duyurular açılışta popup olarak gösterilir; şerit yalnızca eskiler için.
        if (!alive || !announcement || announcement.isFresh) return;
        let dismissed: string | null = null;
        try {
          dismissed = window.localStorage.getItem(STORAGE_KEY);
        } catch {
          // Depolama kapalıysa duyuru her sayfada görünür.
        }
        if (dismissed !== announcement.id) setItem(announcement);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!item) return null;

  function dismiss() {
    try {
      if (item) window.localStorage.setItem(STORAGE_KEY, item.id);
    } catch {
      // Yoksay.
    }
    setItem(null);
  }

  return (
    <div
      role="status"
      className={`flex items-center gap-2 px-4 py-2 text-sm ${item.tone === "warning" ? "bg-destructive text-white" : "bg-primary text-primary-foreground"}`}
    >
      <p className="min-w-0 flex-1">
        {item.message}
        {item.linkHref && item.linkLabel ? (
          item.linkHref.startsWith("/") ? (
            <Link href={item.linkHref} className="ml-2 font-semibold underline">
              {item.linkLabel}
            </Link>
          ) : (
            <a href={item.linkHref} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold underline">
              {item.linkLabel}
            </a>
          )
        ) : null}
      </p>
      <button type="button" onClick={dismiss} aria-label="Duyuruyu kapat" className="grid size-9 shrink-0 place-items-center rounded-full">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
