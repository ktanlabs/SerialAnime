"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Check, Loader2, RotateCcw, Search, X } from "lucide-react";
import { AVATAR_OPTIONS, avatarBySrc } from "@/lib/profile/avatars";
import { cn } from "@/lib/core/cn";

interface AvatarPickerProps {
  /** Kullanıcının şu anki görseli (Google fotoğrafı ya da seçilmiş avatar). */
  initialImage: string | null;
}

/**
 * Hazır anime avatarları: yükleme yok, tek dokunuşla seçilir ve `user.image` güncellenir.
 * Görseller sitenin kendi statik dosyaları olduğu için dış servise istek gitmez.
 */
export function AvatarPicker({ initialImage }: AvatarPickerProps) {
  const [current, setCurrent] = useState<string | null>(initialImage);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const selectedPreset = avatarBySrc(current);
  const normalizedQuery = query.trim().toLocaleLowerCase("tr");
  const filtered = useMemo(
    () =>
      normalizedQuery.length === 0
        ? AVATAR_OPTIONS
        : AVATAR_OPTIONS.filter((option) => option.name.toLocaleLowerCase("tr").includes(normalizedQuery)),
    [normalizedQuery],
  );
  const isGooglePhoto = Boolean(current && !selectedPreset);

  async function save(key: string) {
    if (pending) return;
    setPending(key);
    setError(null);
    try {
      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = (await response.json().catch(() => null)) as { image?: string | null; error?: string } | null;
      if (!response.ok) throw new Error(data?.error ?? "save_failed");
      setCurrent(data?.image ?? null);
    } catch {
      setError("Kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/60 p-3">
        <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-muted ring-2 ring-primary/30">
          {current ? (
            <Image src={current} alt="" fill unoptimized sizes="56px" className="object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-xs font-bold text-muted-foreground">PP</span>
          )}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {selectedPreset ? selectedPreset.name : isGooglePhoto ? "Google fotoğrafın" : "Fotoğraf yok"}
          </p>
          <p className="text-xs text-muted-foreground">
            {selectedPreset
              ? "Hazır avatarlardan biri seçili."
              : isGooglePhoto
                ? "Google hesabından geldi; aşağıdan anime avatarı seçebilirsin."
                : "Aşağıdan bir anime avatarı seç."}
          </p>
        </div>
        {current ? (
          <button
            type="button"
            onClick={() => void save("reset")}
            disabled={pending !== null}
            className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Kaldır
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Avatar ara</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Karakter adıyla ara…"
            className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-9 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground">
          {filtered.length}/{AVATAR_OPTIONS.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          &quot;{query}&quot; için avatar bulunamadı. Farklı bir isim dene.
        </p>
      ) : (
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {filtered.map((option) => {
          const active = current === option.src;
          return (
            <li key={option.key}>
              <button
                type="button"
                onClick={() => void save(option.key)}
                disabled={pending !== null}
                aria-pressed={active}
                title={option.name}
                className={cn(
                  "group relative block aspect-square w-full overflow-hidden rounded-full border-2 transition-transform",
                  active ? "border-primary" : "border-transparent hover:border-input",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  pending === option.key && "opacity-60",
                )}
              >
                <Image
                  src={option.src}
                  alt={option.name}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 22vw, 72px"
                  className="object-cover transition-transform duration-150 group-hover:scale-105"
                />
                {active ? (
                  <span className="absolute inset-0 grid place-items-center bg-black/35">
                    <Check className="size-5 text-white" aria-hidden="true" />
                  </span>
                ) : null}
                {pending === option.key ? (
                  <span className="absolute inset-0 grid place-items-center bg-black/45">
                    <Loader2 className="size-4 animate-spin text-white" aria-hidden="true" />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Profil fotoğrafı yükleme şimdilik kapalı; hazır avatarlardan birini seçebilirsin.
      </p>
    </div>
  );
}
