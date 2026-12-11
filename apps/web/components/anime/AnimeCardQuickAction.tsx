"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface AnimeCardQuickActionProps {
  animeId: number;
  title: string;
}

const ERROR_TEXT = "Kaydedilemedi, tekrar dene";

/**
 * Kart üzerindeki hızlı "kaydet" eylemi.
 *
 * Kayıt durumu ilk bakışta bilinmediği için uydurulmaz: kullanıcı kartın üzerine
 * geldiğinde (ya da klavyeyle odakladığında) bir kez `/api/library/[animeId]` okunur ve
 * gerçek durum gösterilir. Yazma isteği yalnızca `saved` alanını değiştirir; diğer
 * kütüphane alanlarına dokunmaz. Oturum yoksa giriş sayfasına yönlendirilir.
 */
export function AnimeCardQuickAction({ animeId, title }: AnimeCardQuickActionProps) {
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const hydrated = useRef(false);

  /** İlk hover/odakta gerçek durumu oku — her kart için yalnızca bir kez. */
  async function hydrate() {
    if (hydrated.current) return;
    hydrated.current = true;
    const response = await fetch(`/api/library/${animeId}`).catch(() => null);
    if (!response?.ok) return;
    const dto = (await response.json().catch(() => null)) as { saved?: unknown } | null;
    if (typeof dto?.saved === "boolean") setSaved(dto.saved);
  }

  async function toggle() {
    if (pending) return;
    setFailed(false);
    setPending(true);

    const next = !(saved ?? false);
    const response = await fetch(`/api/library/${animeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved: next }),
    }).catch(() => null);

    setPending(false);

    if (!response) {
      setFailed(true);
      return;
    }
    if (response.status === 401) {
      router.push("/giris");
      return;
    }
    if (!response.ok) {
      setFailed(true);
      return;
    }

    const dto = (await response.json().catch(() => null)) as { saved?: unknown } | null;
    hydrated.current = true;
    setSaved(typeof dto?.saved === "boolean" ? dto.saved : next);
    // Raflar ve kitaplık sayaçları sunucuda üretiliyor; tazelensin.
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      onPointerEnter={hydrate}
      onFocus={hydrate}
      aria-pressed={saved ?? undefined}
      aria-label={saved === true ? `${title} kaydedilenlerden çıkar` : `${title} kaydet`}
      title={failed ? ERROR_TEXT : saved === true ? "Kaydedildi" : "Kaydet"}
      className={cn(
        // Mobilde 44 px dokunma hedefi; masaüstünde fare ile küçük ve zarif kalır.
        "pointer-events-auto absolute right-1.5 top-1.5 z-10 grid size-9 place-items-center rounded-full sm:size-8",
        "bg-background/85 text-foreground shadow-sm backdrop-blur-sm",
        "transition-[opacity,background-color,color] duration-200",
        "hover:bg-background focus-visible:bg-background",
        "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
        saved === true && "bg-primary text-primary-foreground hover:bg-primary sm:opacity-100",
        failed && "text-destructive",
      )}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : saved === true ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : (
        <Bookmark className="size-3.5" aria-hidden="true" />
      )}
      <span className="sr-only" role="status">
        {failed ? ERROR_TEXT : ""}
      </span>
    </button>
  );
}
