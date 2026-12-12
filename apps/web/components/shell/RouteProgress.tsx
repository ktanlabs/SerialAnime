"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Sayfa geçişlerinde ince bir ilerleme çubuğu. Yüzen üst çubuğun alt kenarına
 * oturur: havada durmaz, çubuğun kendi çerçevesiyle aynı yüzeyi paylaşır.
 *
 * Durum React'te tutulmaz: çubuk doğrudan DOM üzerinden sürülür (her karede render yok).
 */
export function RouteProgress() {
  const pathname = usePathname();
  const barRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | null>(null);

  // Gezinme tamamlandı: çubuğu sonuna kadar doldur, sonra yumuşakça gizle.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    bar.style.transition = "transform 200ms ease-out, opacity 260ms ease-out 140ms";
    bar.style.transform = "scaleX(1)";
    bar.style.opacity = "0";
    hideTimer.current = window.setTimeout(() => {
      bar.style.transition = "none";
      bar.style.transform = "scaleX(0)";
    }, 460);
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [pathname]);

  // İç bağlantıya tıklanınca çubuğu hemen göster.
  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || anchor.target === "_blank" || anchor.hasAttribute("download") || href.startsWith("#")) return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      const bar = barRef.current;
      if (!bar) return;
      bar.style.transition = "transform 800ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 120ms linear";
      bar.style.transform = "scaleX(0.72)";
      bar.style.opacity = "1";
    }

    document.addEventListener("click", onPointerDown, true);
    return () => document.removeEventListener("click", onPointerDown, true);
  }, []);

  return (
    <div
      ref={barRef}
      aria-hidden="true"
      className="accent-gradient pointer-events-none absolute inset-x-4 -bottom-px z-10 h-[2px] origin-left rounded-full opacity-0"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
