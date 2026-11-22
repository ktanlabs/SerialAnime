"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { PROFILE_BANNERS } from "@/lib/profile/banners";
import { cn } from "@/lib/core/cn";

interface BannerPickerProps {
  initialKey: string;
}

/**
 * Varsayılan banner seçici: yükleme yok, altı hazır sahne. Seçim `equipped_items`
 * içinde `banner_preset` olarak saklanır ve herkese açık profilde de görünür.
 */
export function BannerPicker({ initialKey }: BannerPickerProps) {
  const [current, setCurrent] = useState(initialKey);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(key: string) {
    if (pending || key === current) return;
    setPending(key);
    setError(null);
    try {
      const response = await fetch("/api/profile/banner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (!response.ok) throw new Error();
      setCurrent(key);
    } catch {
      setError("Banner kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {PROFILE_BANNERS.map((banner) => {
          const active = banner.key === current;
          return (
            <li key={banner.key}>
              <button
                type="button"
                onClick={() => void save(banner.key)}
                disabled={pending !== null}
                aria-pressed={active}
                className={cn(
                  "group block w-full overflow-hidden rounded-lg bg-muted/40 text-left transition-colors",
                  active ? "ring-2 ring-primary" : "ring-1 ring-transparent hover:ring-foreground/20",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  pending === banner.key && "opacity-70",
                )}
              >
                <span className={cn("relative block aspect-[16/5] w-full", banner.className)} aria-hidden="true">
                  {active ? (
                    <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
                      <Check className="size-3" />
                    </span>
                  ) : null}
                  {pending === banner.key ? (
                    <span className="absolute inset-0 grid place-items-center bg-black/30">
                      <Loader2 className="size-4 animate-spin text-white" />
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center justify-between gap-1 px-2.5 py-2">
                  <span className="truncate text-xs font-semibold">{banner.name}</span>
                  {banner.key === "sakura" ? (
                    <span className="shrink-0 text-[0.6rem] font-semibold uppercase tracking-wide text-muted-foreground">Varsayılan</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">Seçtiğin banner profilinin üst kısmında, herkese açık görünümde de çıkar.</p>
    </div>
  );
}
