"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Sayfa geçişi: her rota değişiminde içerik tek seferlik, ucuz bir giriş animasyonuyla gelir.
 * Yalnızca opacity + transform kullanır; düzen kaymaz. `prefers-reduced-motion` ve
 * "Sakin hareket" tercihi global CSS'te animasyonu fiilen kapatır.
 */
export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
