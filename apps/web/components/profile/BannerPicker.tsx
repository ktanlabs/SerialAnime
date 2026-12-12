/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Check, ImageIcon, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface BannerPickerProps {
  /** `preset:<key>`, `color:<hex>`, `image:<url>` ya da boş. */
  initialValue: string;
}

interface SearchHit {
  id: number;
  title: string;
  slug: string;
  coverUrl?: string | null;
}

const COLORS = ["#1d4ed8", "#0ea5e9", "#14b8a6", "#22c55e", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#0f172a"] as const;

/**
 * Profil kapağı: hazır sahneler yok. Kullanıcı ya düz renk seçer ya da aradığı
 * animenin kapağını arar. Seçim `banner_preset` türünde saklanır.
 */
export function BannerPicker({ initialValue }: BannerPickerProps) {
  const [current, setCurrent] = useState(initialValue);
  const [color, setColor] = useState(() => (/^#[0-9a-f]{6}$/i.test(initialValue) ? initialValue : "#1d4ed8"));
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/search?type=anime&q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { results?: SearchHit[] };
        setHits((data.results ?? []).filter((hit) => hit.coverUrl).slice(0, 8));
      } catch {
        if (!controller.signal.aborted) setHits([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function save(payload: { color?: string; image?: string }, token: string) {
    if (pending) return;
    setPending(token);
    setError(null);
    try {
      const response = await fetch("/api/profile/banner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error();
      setCurrent(token);
    } catch {
      setError("Kapak kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[0.75rem] font-semibold text-foreground">Renk</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {COLORS.map((value) => {
            const active = current === `color:${value}`;
            return (
              <button
                key={value}
                type="button"
                onClick={() => void save({ color: value }, `color:${value}`)}
                disabled={pending !== null}
                aria-label={`Renk ${value}`}
                aria-pressed={active}
                className={cn(
                  "grid size-8 place-items-center rounded-full ring-1 ring-foreground/15 transition-transform active:scale-95",
                  active && "ring-2 ring-primary ring-offset-2 ring-offset-card",
                )}
                style={{ backgroundColor: value }}
              >
                {active ? <Check className="size-4 text-white" aria-label="Seçili" /> : null}
              </button>
            );
          })}
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border bg-card px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <span className="size-3 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            Özel renk
            <input
              type="color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="sr-only"
              aria-label="Özel renk seç"
            />
          </label>
          <button
            type="button"
            onClick={() => void save({ color }, `color:${color}`)}
            disabled={pending !== null}
            className="press-flat inline-flex h-8 items-center rounded-control bg-secondary px-3 text-xs font-semibold text-foreground"
          >
            {pending === `color:${color}` ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : "Uygula"}
          </button>
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <p className="flex items-center gap-1.5 text-[0.75rem] font-semibold text-foreground">
          <ImageIcon className="size-3.5 text-primary" aria-hidden="true" />
          Anime kapağı
        </p>
        <label className="mt-2 flex h-10 items-center gap-2 rounded-control border bg-card px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Anime adı ara"
            className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
          {searching ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
        </label>

        {hits.length > 0 ? (
          <ul className="mt-2 grid grid-cols-4 gap-1.5">
            {hits.map((hit) => {
              const token = `image:${hit.coverUrl}`;
              const active = current === token;
              return (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => void save({ image: hit.coverUrl as string }, token)}
                    disabled={pending !== null}
                    aria-pressed={active}
                    title={hit.title}
                    className={cn(
                      "relative block aspect-[2/3] w-full overflow-hidden rounded-control border bg-muted transition-transform active:scale-95",
                      active && "ring-2 ring-primary",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- arama sonucu küçük afiş */}
                    <img src={hit.coverUrl as string} alt="" className="size-full object-cover" loading="lazy" />
                    {active ? (
                      <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" aria-hidden="true" />
                      </span>
                    ) : null}
                    {pending === token ? (
                      <span className="absolute inset-0 grid place-items-center bg-black/40">
                        <Loader2 className="size-4 animate-spin text-white" aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : query.trim().length >= 2 && !searching ? (
          <p className="mt-2 text-xs text-muted-foreground">Kapak bulunamadı. Adı kısaltıp tekrar dene.</p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
