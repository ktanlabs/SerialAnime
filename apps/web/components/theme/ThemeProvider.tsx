"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { THEME_STORAGE_KEY } from "@/lib/core/theme";

/**
 * Tema sağlayıcısı (next-themes).
 * - `attribute="data-theme"` → CSS'te `[data-theme="dark"]` seçicileri çalışır.
 * - `enableSystem` → "Sistem" seçeneği işletim sistemi temasını izler.
 * - `disableTransitionOnChange` → tema değişiminde renk geçişleri üst üste binmez.
 * İki tema vardır: açık ve koyu. Varsayılan koyudur (Unbound'un vitrini koyu).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="dark"
      enableSystem
      enableColorScheme
      themes={["light", "dark"]}
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
