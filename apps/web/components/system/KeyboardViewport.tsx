"use client";

import { useEffect } from "react";

/**
 * Klavyeye duyarlı görünüm alanı.
 *
 * iOS Safari ve Android WebView klavyeyi görünür alanın üstüne bindirir. `visualViewport`
 * yüksekliği ile pencere yüksekliği arasındaki fark `--keyboard-inset` değişkenine yazılır;
 * sabit alt çubuklar, sohbet yazma alanları ve form düğmeleri bu değişkeni kullanarak
 * klavyenin hemen üzerinde kalır. Odaklanan metin kutusu da görünür alana kaydırılır.
 */
export function KeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (!viewport) return;
        const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        root.style.setProperty("--keyboard-inset", `${Math.round(inset)}px`);
        root.style.setProperty("--app-height", `${Math.round(viewport.height)}px`);
        root.classList.toggle("keyboard-open", inset > 120);
      });
    };

    const ensureVisible = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      if (!element) return;
      if (!element.matches("input, textarea, select, [contenteditable='true']")) return;
      window.setTimeout(() => {
        try {
          element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
        } catch {
          element.scrollIntoView();
        }
      }, 260);
    };

    const onFocusIn = (event: FocusEvent) => ensureVisible(event.target);
    const onViewportScroll = () => {
      update();
      const active = document.activeElement;
      if (active && active.matches("input, textarea, select, [contenteditable='true']")) {
        // iOS bazen odaklı alanı klavyenin altında bırakır: görünür alanın içine çek.
        const rect = active.getBoundingClientRect();
        const visibleBottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
        if (rect.bottom > visibleBottom - 12 || rect.top < 8) {
          try {
            active.scrollIntoView({ block: "center" });
          } catch {
            /* yoksay */
          }
        }
      }
    };

    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", onViewportScroll);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", onViewportScroll);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", onFocusIn);
      root.style.removeProperty("--keyboard-inset");
      root.style.removeProperty("--app-height");
      root.classList.remove("keyboard-open");
    };
  }, []);

  return null;
}
