"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Gecikme (saniye): aynı ızgaradaki kartlar sırayla açılsın diye. */
  delay?: number;
  /** Açılış yüksekliği (px). */
  y?: number;
  /** Açılış süresi (saniye). */
  duration?: number;
}

/**
 * Kaydırmayla açılan blok.
 *
 * Hareket yalnızca opacity + transform: düzen kaymaz, `position: fixed` çocuklar
 * etkilenmez (animasyon biterken transform tamamen kalkar). Hareket azaltma
 * tercihinde hiç animasyon kurulmaz, içerik doğrudan çizilir.
 */
export function Reveal({ children, className, delay = 0, y = 26, duration = 0.7 }: RevealProps) {
  const reduce = useReducedMotion();

  if (reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
