"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ExternalLink, Link2 } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface Preview {
  path: string;
  badge: string;
  title: string;
  subtitle: string;
  image: string | null;
  external?: boolean;
}

const URL_PATTERN = /https?:\/\/[^\s<>"']+|\/(?:anime|oda)\/[A-Za-z0-9ğüşöçıİĞÜŞÖÇ_\-/]+/i;

type LinkTarget = { kind: "internal"; path: string } | { kind: "external"; url: string };

function findLink(text: string, originHost: string): LinkTarget | null {
  const match = text.match(URL_PATTERN);
  if (!match) return null;
  const candidate = match[0].replace(/[).,;:!?]+$/, "");
  try {
    if (candidate.startsWith("/")) {
      const parsed = new URL(candidate, `https://${originHost}`);
      return { kind: "internal", path: parsed.pathname };
    }
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const allowed = new Set([originHost, window.location.host, "serialanime.us.ci", "www.serialanime.us.ci"]);
    if (allowed.has(parsed.host)) {
      return { kind: "internal", path: parsed.pathname + parsed.search };
    }
    return { kind: "external", url: parsed.toString() };
  } catch {
    return null;
  }
}

/**
 * Mesaj veya gönderi gövdesindeki ilk bağlantıyı görsel önizleme kartına dönüştürür.
 * Site içi bağlantılar anime/bölüm/oda kartı olur; dış bağlantılar Open Graph verileriyle
 * (görsel, başlık, açıklama, site adı) gösterilir. Ham URL kartta görünmez.
 */
export function LinkPreviewCard({ text, className }: { text: string; className?: string }) {
  const host = typeof window !== "undefined" ? window.location.host : "serialanime.us.ci";
  const hasLink = useMemo(() => /(?:https?:\/\/|\/(?:anime|oda)\/)/i.test(text), [text]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasLink) {
      setPreview(null);
      return;
    }
    const link = findLink(text, host);
    if (!link) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    setFailed(false);
    setPreview(null);
    const query =
      link.kind === "internal"
        ? `path=${encodeURIComponent(link.path)}`
        : `url=${encodeURIComponent(link.url)}`;
    fetch(`/api/link-preview?${query}`, {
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

  const inner = (
    <>
      <span className="relative h-[4.25rem] w-[7rem] shrink-0 overflow-hidden rounded-xl bg-secondary sm:h-[4.75rem] sm:w-[8rem]">
        {preview.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- küçük önizleme görseli
          <img src={preview.image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground">
            <Link2 className="size-4" aria-hidden="true" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 self-center">
        <span className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-primary">
          {preview.external ? <ExternalLink className="size-3 shrink-0" aria-hidden="true" /> : null}
          <span className="truncate">{preview.badge}</span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm font-semibold leading-snug">{preview.title}</span>
        {preview.subtitle ? (
          <span className="mt-0.5 line-clamp-2 block text-[0.72rem] leading-snug text-muted-foreground">
            {preview.subtitle}
          </span>
        ) : null}
      </span>
    </>
  );

  const classes = cn(
    "group/link mt-2 flex gap-3 overflow-hidden rounded-2xl border border-border/70 bg-background/60 p-2 transition-colors hover:bg-background/90",
    className,
  );

  if (preview.external) {
    return (
      <a
        href={preview.path}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        onPointerDown={(event) => event.stopPropagation()}
        className={classes}
      >
        {inner}
      </a>
    );
  }

  return (
    <Link href={preview.path} onPointerDown={(event) => event.stopPropagation()} className={classes}>
      {inner}
      <ArrowUpRight
        className="mt-1 size-3.5 shrink-0 self-start opacity-0 transition-opacity group-hover/link:opacity-100"
        aria-hidden="true"
      />
    </Link>
  );
}
