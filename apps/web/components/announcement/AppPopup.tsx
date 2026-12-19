"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { fetchSharedJson, invalidateSharedJson } from "@/lib/core/client-fetch";

interface PopupDto {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonHref: string | null;
  accent: "primary" | "sakura" | "mikan" | "ink";
}

/** Vurgu rengi → tema jetonları. Buton ve üst şerit aynı rengi paylaşır. */
const ACCENT: Record<PopupDto["accent"], { chip: string; button: string; glow: string }> = {
  primary: {
    chip: "bg-accent-soft text-primary",
    button: "bg-primary text-primary-foreground hover:bg-primary/90",
    glow: "from-primary/25",
  },
  sakura: {
    chip: "bg-sakura/15 text-sakura",
    button: "bg-sakura text-sakura-foreground hover:bg-sakura/90",
    glow: "from-sakura/25",
  },
  mikan: {
    chip: "bg-mikan/20 text-foreground",
    button: "bg-mikan text-mikan-foreground hover:bg-mikan/90",
    glow: "from-mikan/30",
  },
  ink: {
    chip: "bg-foreground/10 text-foreground",
    button: "bg-foreground text-background hover:bg-foreground/90",
    glow: "from-foreground/15",
  },
};

const storageKey = (id: string) => `serialanime.popup.${id}`;

/**
 * Yönetimden yayınlanan popup. Kullanıcı başına yalnızca BİR kez açılır:
 *  - oturum varsa "gördü" kaydı sunucuda (`popup_seen`) tutulur, cihaz değişse de tekrar çıkmaz;
 *  - misafirde aynı bilgi tarayıcı deposunda tutulur.
 */
export function AppPopup() {
  const [item, setItem] = useState<PopupDto | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSharedJson<{ popup?: PopupDto | null }>("/api/popup", 60_000)
      .then((data) => {
        const popup = data?.popup;
        if (!alive || !popup) return;
        let seen = false;
        try {
          seen = window.localStorage.getItem(storageKey(popup.id)) === "1";
        } catch {
          // Depolama kapalıysa popup yine gösterilir.
        }
        if (!seen) setItem(popup);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const close = useCallback(() => {
    if (!item) return;
    try {
      window.localStorage.setItem(storageKey(item.id), "1");
    } catch {
      // Yoksay.
    }
    // Sunucuya "gördü" bilgisi: hata olsa da arayüzü kilitlemez.
    void fetch("/api/popup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ popupId: item.id }),
    })
      .then(() => invalidateSharedJson("/api/popup"))
      .catch(() => undefined);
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

  const accent = ACCENT[item.accent] ?? ACCENT.primary;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-popup-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="rise-in relative w-full max-w-md overflow-hidden rounded-surface border bg-card shadow-float">
        <div className="relative">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- yönetimden gelen dış görsel; boyut oranı korunur
            <img
              src={item.imageUrl}
              alt=""
              className="max-h-56 w-full bg-muted object-cover"
              loading="eager"
              decoding="async"
            />
          ) : (
            <div className={cn("h-1.5 w-full bg-gradient-to-r to-transparent", accent.glow)} aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={close}
            aria-label="Popup'ı kapat"
            className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5">
          <p className="inline-flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Sparkles className="size-3 text-primary" aria-hidden="true" />
            Duyuru
          </p>
          <h2 id="app-popup-title" className="mt-3 text-xl font-bold tracking-tight text-balance">
            {item.title}
          </h2>
          {item.description ? (
            <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={close}
              className="inline-flex h-10 items-center justify-center rounded-control border border-border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              Kapat
            </button>
            {item.buttonHref && item.buttonLabel ? (
              item.buttonHref.startsWith("/") ? (
                <Link
                  href={item.buttonHref}
                  onClick={close}
                  className={cn("inline-flex h-10 items-center justify-center rounded-control px-4 text-sm font-semibold shadow-sm transition-colors", accent.button)}
                >
                  {item.buttonLabel}
                </Link>
              ) : (
                <a
                  href={item.buttonHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={close}
                  className={cn("inline-flex h-10 items-center justify-center rounded-control px-4 text-sm font-semibold shadow-sm transition-colors", accent.button)}
                >
                  {item.buttonLabel}
                </a>
              )
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
