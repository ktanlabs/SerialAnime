"use client";

import { useEffect, useRef, useState } from "react";

interface HideOnScrollOptions {
  /** Yön değişimini saymak için gereken minimum kaydırma (px). */
  threshold?: number;
  /** Sayfanın bu kadar üstündeyken çubuk her zaman görünür (px). */
  topOffset?: number;
}

/**
 * Aşağı kaydırınca `true` (gizle), yukarı kaydırınca `false` (göster) döner.
 * Pasif dinleyici + rAF: ana iş parçacığını meşgul etmez, layout tetiklemez.
 */
export function useHideOnScroll({ threshold = 8, topOffset = 64 }: HideOnScrollOptions = {}) {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    lastY.current = window.scrollY;

    const update = () => {
      ticking.current = false;
      const y = Math.max(window.scrollY, 0); // iOS lastik etkisi negatif değer verebilir
      const delta = y - lastY.current;

      if (y < topOffset) {
        setHidden(false);
        lastY.current = y;
        return;
      }

      if (Math.abs(delta) >= threshold) {
        setHidden(delta > 0);
        lastY.current = y;
      }
    };

    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold, topOffset]);

  return hidden;
}
