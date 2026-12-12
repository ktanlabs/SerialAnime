"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/lib/core/cn";

/**
 * Uygulama/açılış ekranı: logo döner, sonra kaybolur.
 * Yalnızca ilk yüklemede gösterilir.
 */
export function SplashOverlay() {
  const [visible, setVisible] = useState(true);
  const [hiding, setHiding] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHiding(true);
      window.setTimeout(() => setVisible(false), 300);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[2147483647] grid place-items-center bg-[#0b0b0f] transition-opacity duration-300",
        hiding && "opacity-0",
      )}
      aria-hidden="true"
    >
      <BrandMark className="size-24 animate-spin rounded-[26%]" />
    </div>
  );
}