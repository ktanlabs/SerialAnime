"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useHydrated } from "@/lib/core/hydration";
import { Button } from "@/components/ui/button";

/**
 * Tema düğmesi — yalnızca iki tema: açık ve koyu.
 *
 * Tek dokunuşla diğerine geçer; seçim next-themes ile bu cihazda saklanır ve
 * ilk boyamadan önce uygulanır (yanıp sönme yok). "Sistem" seçeneği Ayarlar →
 * Görünüm bölümünde durur; üst çubukta yalnızca hızlı geçiş vardır.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const dark = hydrated ? resolvedTheme !== "light" : true;
  const label = dark ? "Açık temaya geç" : "Koyu temaya geç";

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={className}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}

export default ThemeToggle;
