"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/core/cn";

interface RailScrollerProps {
  /** Liste için erişilebilir ad (ör. raf başlığı). */
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * Yatay raf + masaüstü kaydırma okları.
 *
 * Kaydırma hâlâ yerel ve CSS'tir: tekerlek, dokunma ve klavye ile çalışır; oklar
 * yalnızca masaüstünde, fare rafın üstündeyken görünür. Ok düğmeleri rafın sonuna
 * gelindiğinde devre dışı kalır (görünmez olur), böylece boşa tıklama olmaz.
 * Kenar durumu `scroll` ve boyut değişiminde ölçülür; JS yoksa raf yine kaydırılır.
 */
export function RailScroller({ label, children, className }: RailScrollerProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const sync = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 4, end: max <= 4 || el.scrollLeft >= max - 4 });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [sync]);

  function page(direction: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.85, 240), behavior: "smooth" });
  }

  return (
    <div className="group/rail relative">
      <ul
        ref={trackRef}
        aria-label={label}
        className={cn("rail py-1.5", className)}
      >
        {children}
      </ul>

      <RailArrow
        side="start"
        disabled={edges.start}
        onClick={() => page(-1)}
        label={`${label}: geri kaydır`}
      />
      <RailArrow
        side="end"
        disabled={edges.end}
        onClick={() => page(1)}
        label={`${label}: ileri kaydır`}
      />
    </div>
  );
}

function RailArrow({
  side,
  disabled,
  onClick,
  label,
}: {
  side: "start" | "end";
  disabled: boolean;
  onClick: () => void;
  label: string;
}) {
  const Icon = side === "start" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      tabIndex={disabled ? -1 : 0}
      className={cn(
        "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full",
        "bg-background/85 text-foreground shadow-lg ring-1 ring-border backdrop-blur-sm",
        "transition-[opacity,background-color] duration-200 hover:bg-background",
        "focus-visible:opacity-100 lg:grid",
        side === "start" ? "-left-3" : "-right-3",
        disabled
          ? "pointer-events-none opacity-0"
          : "opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
