"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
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

  const selectedPreset = avatarBySrc(current);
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
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
        <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-2 ring-accent/30">
          {current ? (
            <Image src={current} alt="" fill unoptimized sizes="56px" className="object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-xs font-bold text-muted">PP</span>
          )}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {selectedPreset ? selectedPreset.name : isGooglePhoto ? "Google fotoğrafın" : "Fotoğraf yok"}
          </p>
          <p className="text-xs text-muted">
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
            className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold text-muted transition-colors hover:text-fg disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Kaldır
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {AVATAR_OPTIONS.map((option) => {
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
                  active ? "border-accent" : "border-transparent hover:border-line-strong",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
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

      <p className="text-xs text-muted">
        Profil fotoğrafı yükleme şimdilik kapalı; hazır avatarlardan birini seçebilirsin.
      </p>
    </div>
  );
}
