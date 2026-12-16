"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Link2 } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface Preview {
  path: string;
  badge: string;
  title: string;
  subtitle: string;
  image: string | null;
}

const URL_PATTERN = /https?:\/\/[^\s<>"']+|\/(?:anime|oda)\/[A-Za-z0-9ğüşöçıİĞÜŞÖÇ_\-/]+/i;

function findInternalLink(text: string, originHost: string): string | null {
  const match = text.match(URL_PATTERN);
  if (!match) return null;
  let candidate = match[0].replace(/[).,;:!?]+$/, "");
  try {
    if (candidate.startsWith("/")) {
      const parsed = new URL(candidate, `https://${originHost}`);
      return parsed.pathname;
    }
    const parsed = new URL(candidate);
    const allowed = new Set([originHost, window.location.host, "serialanime.us.ci", "www.serialanime.us.ci"]);
    if (!allowed.has(parsed.host)) return null;
    return parsed.pathname + parsed.search;
  } catch {
    return null;
  }
}

/**
 * Mesaj veya gönderi gövdesindeki ilk site içi bağlantıyı (anime, bölüm, oda)
 * küçük bir önizleme kartına dönüştürür. Dış bağlantılar için ağ isteği yapılmaz.
 */
export function LinkPreviewCard({ text, className }: { text: string; className?: string }) {
  const host = typeof window !== "undefined" ? window.location.host : "serialanime.us.ci";
  // Metnin bağlantı içerip içermediğini ilk render'da belirle; içermiyorsa istek atmıyoruz.
  const hasLink = useMemo(() => /(?:https?:\/\/|\/(?:anime|oda)\/)/i.test(text), [text]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasLink) {
      setPreview(null);
      return;
    }
    const link = findInternalLink(text, host);
    if (!link) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    setFailed(false);
    fetch(`/api/link-preview?path=${encodeURIComponent(link)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : { preview: null }))
      .then((data: { preview?: Preview | null }) => {
        if (!controller.signal.aborted) setPreview(data.preview ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [text, hasLink, host]);

  if (!preview || failed) return null;

  return (
    <Link
      href={preview.path}
      onPointerDown={(event) => event.stopPropagation()}
      className={cn(
        "group/link mt-2 flex gap-3 overflow-hidden rounded-2xl border border-border/70 bg-background/60 p-2 transition-colors hover:bg-background/90",
        className,
      )}
    >
      <span className="relative h-[3.25rem] w-[5.5rem] shrink-0 overflow-hidden rounded-xl bg-secondary">
        {preview.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- küçük önizleme kapağı
          <img src={preview.image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground">
            <Link2 className="size-4" aria-hidden="true" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 self-center">
        <span className="block text-[0.65rem] font-bold uppercase tracking-[0.1em] text-primary">
          {preview.badge}
        </span>
        <span className="mt-0.5 block truncate text-sm font-semibold">{preview.title}</span>
        <span className="mt-0.5 flex items-center gap-1 truncate text-[0.72rem] text-muted-foreground">
          {preview.subtitle}
          <ArrowUpRight className="size-3 shrink-0 opacity-0 transition-opacity group-hover/link:opacity-100" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}