"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { THEME_STORAGE_KEY } from "@/lib/core/theme";

/**
 * Tema sağlayıcısı (next-themes).
 * - `attribute="data-theme"` → CSS'te `:root[data-theme="dark"]` seçicileri çalışır.
 * - `enableSystem` → "Sistem" seçeneği işletim sistemi temasını izler.
 * - `disableTransitionOnChange` → tema değişiminde renk geçişleri üst üste binmez.
 * Varsayılan koyu: yayın platformu düzeni afişi öne çıkarır, ilk izlenim sayfanın
 * değil görselin parlamasıdır. Kullanıcı Ayarlar > Görünüm'den aydınlığa geçebilir.
 * Yalnızca aydınlık/karanlık değil, AMOLED de bir tema olarak tanımlı.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="dark"
      enableSystem
      enableColorScheme
      themes={["light", "dark", "amoled"]}
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
