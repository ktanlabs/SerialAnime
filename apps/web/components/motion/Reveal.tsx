"use client";

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { revealStyle } from "@/components/motion/reveal-style";
import { cn } from "@/lib/core/cn";

type RevealProps = ComponentProps<"div"> & {
  /** Görünür olduktan sonra beklenecek saniye. */
  delay?: number;
};

/** Kaydırmayla giren bölümün başlangıç karesi. */
const HIDDEN: CSSProperties & Record<`--${string}`, string | number> = {
  opacity: 0,
  transform: "translateY(16px)",
  filter: "blur(4px)",
};

/** Giriş için ekranda görünmesi gereken pay. */
const VISIBLE_SHARE = 0.3;

/**
 * Bölüm girişi — Unbound'ın Reveal'i.
 *
 * Görünüm alanına girince bir kez oynar; `animate-reveal` bittiğinde kendi
 * stillerini bırakır, böylece içindeki cam/gölge katmanları bozulmaz.
 */
export function Reveal({ delay = 0, className, style, ...props }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: VISIBLE_SHARE },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-reveal
      className={cn(shown && "animate-reveal", className)}
      style={{ ...(shown ? revealStyle("scroll", delay * 1000) : HIDDEN), ...style }}
      {...props}
    />
  );
}

export default Reveal;
