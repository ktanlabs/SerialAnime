"use client";

import { useState } from "react";
import { Tv } from "lucide-react";
import {
  isTvDevModeAvailable,
  setDevTv,
  setTvPairPreview,
  setTvSkipPairing,
  useIsTv,
  useTvPairPreview,
  useTvSkipPairing,
} from "@/lib/platform/capacitor";
import { cn } from "@/lib/core/cn";

/**
 * Yalnızca geliştirme derlemesinde görünen TV deneme paneli.
 *
 * Android derlemesi olmadan TV arayüzünü, kumanda tuşlarını ve eşleştirme ekranını
 * tarayıcıda denemeyi sağlar. Üretim derlemesinde hiçbir şey göstermez.
 */
export function TvDevToggle() {
  const available = isTvDevModeAvailable();
  const tv = useIsTv();
  const pairPreview = useTvPairPreview();
  const skipPairing = useTvSkipPairing();
  const [open, setOpen] = useState(false);

  if (!available) return null;

  return (
    <aside
      data-tv-dev
      className="fixed bottom-3 right-3 z-[110] flex flex-col items-end gap-2 text-left"
    >
      {open ? (
        <div className="w-64 rounded-surface border bg-card/95 p-3 text-xs shadow-surface backdrop-blur">
          <p className="mb-2 font-semibold text-foreground">TV deneme paneli</p>

          <button
            type="button"
            onClick={() => setDevTv(!tv)}
            className={cn(
              "flex w-full items-center gap-2 rounded-control px-2.5 py-2 font-semibold",
              tv ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground",
            )}
          >
            <Tv className="size-4" aria-hidden="true" />
            TV modu: {tv ? "açık" : "kapalı"}
          </button>

          <label className="mt-2 flex items-center gap-2 px-1 py-1.5 text-muted-foreground">
            <input
              type="checkbox"
              checked={pairPreview}
              onChange={(event) => setTvPairPreview(event.target.checked)}
              className="size-4 accent-primary"
            />
            Eşleştirme ekranını göster
          </label>

          <label className="flex items-center gap-2 px-1 py-1.5 text-muted-foreground">
            <input
              type="checkbox"
              checked={skipPairing}
              onChange={(event) => setTvSkipPairing(event.target.checked)}
              className="size-4 accent-primary"
            />
            Eşleştirmeyi atla
          </label>

          <button
            type="button"
            onClick={() => setDevTv(null)}
            className="mt-1 w-full rounded-control px-2.5 py-1.5 text-left text-muted-foreground hover:bg-muted/60"
          >
            Otomatik tespite dön
          </button>

          <dl className="mt-2 space-y-0.5 border-t pt-2 text-muted-foreground">
            <div className="flex justify-between gap-2">
              <dt>Oklar</dt>
              <dd>Odak / sarma / ses</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Enter</dt>
              <dd>Seç / oynat</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Esc</dt>
              <dd>Geri</dd>
            </div>
          </dl>
          <p className="mt-2 text-[0.6875rem] text-muted-foreground">
            Ayrıca <code>?tv=1</code> adresi de TV modunu açar.
          </p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border bg-card/95 px-3 py-1.5 text-xs font-semibold shadow-surface backdrop-blur hover:bg-muted/60"
        aria-expanded={open}
      >
        TV {tv ? "açık" : "kapalı"}
      </button>
    </aside>
  );
}
