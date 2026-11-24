"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { useAnimePreview } from "@/components/anime/AnimePreviewProvider";

type PreviewLinkProps = Omit<ComponentProps<typeof Link>, "href" | "children"> & {
  anime: AnimeCardData;
  children: ReactNode;
};

/**
 * Afiş bağlantısı: ana sayfada önce alt önizlemeyi açar, önizleme yoksa normal
 * gezinir. Yeni sekme/pencere kısayolları (Ctrl/Cmd/Shift/Alt) bozulmaz; sağ tık
 * ve orta tık da tarayıcının kendi davranışında kalır.
 */
export function PreviewLink({ anime, children, onClick, "aria-label": ariaLabel, ...rest }: PreviewLinkProps) {
  const preview = useAnimePreview();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (!preview || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    preview.open(anime);
  }

  return (
    <Link
      {...rest}
      href={`/anime/${anime.slug}`}
      aria-haspopup={preview ? "dialog" : undefined}
      aria-label={preview ? (ariaLabel ?? `${anime.title} — hızlı önizleme`) : ariaLabel}
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}
