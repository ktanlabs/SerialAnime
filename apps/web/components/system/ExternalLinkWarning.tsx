"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

function isExternalHref(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;
  try {
    const url = new URL(href, window.location.origin);
    const own = new Set([
      window.location.host,
      "serialanime.us.ci",
      "www.serialanime.us.ci",
    ]);
    return !own.has(url.host);
  } catch {
    return false;
  }
}

/**
 * Site genelinde harici bağlantı uyarısı. Herhangi bir sayfadaki dış adrese tıklanınca
 * kullanıcıya siteden ayrılacağı söylenir; onaylarsa bağlantı yeni sekmede açılır.
 */
export function ExternalLinkWarning() {
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (!isExternalHref(href)) return;
      if (anchor.dataset.skipExternalWarning === "true") return;
      event.preventDefault();
      event.stopPropagation();
      setPending(anchor.href);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  let host = "";
  try {
    host = pending ? new URL(pending).host : "";
  } catch {
    host = "";
  }

  return (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) setPending(null);
      }}
      title="Siteden ayrılıyorsun"
      description={
        <span className="flex flex-col gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <ExternalLink className="size-4" aria-hidden="true" />
            {host || "Harici site"}
          </span>
          <span>
            Bu bağlantı SerialAnime dışındaki bir siteye gider. Açacağın sitenin içeriğinden
            SerialAnime sorumlu değildir.
          </span>
          <span className="break-all rounded-control bg-muted/60 px-2.5 py-2 text-xs text-muted-foreground">
            {pending}
          </span>
        </span>
      }
      confirmLabel="Devam et ve aç"
      onConfirm={() => {
        if (pending) window.open(pending, "_blank", "noopener,noreferrer");
        setPending(null);
      }}
    />
  );
}
