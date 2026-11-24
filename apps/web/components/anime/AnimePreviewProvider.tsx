"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { AnimePreviewSheet } from "@/components/anime/AnimePreviewSheet";

interface PreviewContextValue {
  /** Karttan hızlı önizlemeyi açar. */
  open: (anime: AnimeCardData) => void;
}

const PreviewContext = createContext<PreviewContextValue | null>(null);

/** Sağlayıcı yoksa `null` döner: kart normal bağlantı gibi davranır. */
export function useAnimePreview() {
  return useContext(PreviewContext);
}

/**
 * Ana sayfa sarmalayıcısı: tüm afiş kartları aynı önizleme sayfasını paylaşır.
 * Kartlar sunucuda çizilmeye devam eder; yalnızca tıklama davranışı istemcidedir.
 */
export function AnimePreviewProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<AnimeCardData | null>(null);
  const [open, setOpen] = useState(false);

  const openPreview = useCallback((anime: AnimeCardData) => {
    setSelected(anime);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ open: openPreview }), [openPreview]);

  return (
    <PreviewContext.Provider value={value}>
      {children}
      <AnimePreviewSheet anime={selected} open={open} onOpenChange={setOpen} />
    </PreviewContext.Provider>
  );
}
