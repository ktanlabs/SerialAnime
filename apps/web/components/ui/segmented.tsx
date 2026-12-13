"use client";

import Link from "next/link";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/core/cn";

/*
 * Segmented — Unbound'ın kapsül gezinmesi.
 *
 * Tek bir yumuşak kapsül (pill) tek yerde durur; imleç bir öğeden diğerine
 * geçtiğinde kapsül eski kutusundan yenisine kayar. Kayma `animate()` ile
 * inset'ler üzerinden yapılır: kapsül gerçek boyutunu ve köşe yarıçapını korur.
 */

type SegmentedTone = "card" | "header";

type SegmentedContextValue = {
  highlighted: string | null;
  setHovered: (value: string | null) => void;
  lastPill: RefObject<DOMRect | null>;
};

const PILL_TIMING: KeyframeAnimationOptions = {
  duration: 250,
  easing: "cubic-bezier(0.23, 1, 0.32, 1)",
};

const TONES: Record<SegmentedTone, string> = {
  card: "[--segmented-bg:var(--card)] [--segmented-pill:var(--accent)]",
  header: "[--segmented-bg:var(--header)] [--segmented-pill:var(--header-pill)]",
};

const SegmentedContext = createContext<SegmentedContextValue | null>(null);

function useSegmented(): SegmentedContextValue {
  const context = useContext(SegmentedContext);
  if (!context) throw new Error("SegmentedItem, Segmented içinde kullanılmalıdır.");
  return context;
}

function SegmentedPill() {
  const { lastPill } = useSegmented();
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current;
    if (!pill) return;

    const from = lastPill.current;
    const to = pill.getBoundingClientRect();

    if (from) {
      pill.animate(
        {
          top: [`${from.top - to.top}px`, "0px"],
          right: [`${to.right - from.right}px`, "0px"],
          bottom: [`${to.bottom - from.bottom}px`, "0px"],
          left: [`${from.left - to.left}px`, "0px"],
        },
        PILL_TIMING,
      );
    }

    return () => {
      lastPill.current = pill.getBoundingClientRect();
      queueMicrotask(() => {
        lastPill.current = null;
      });
    };
  }, [lastPill]);

  return (
    <span
      ref={ref}
      data-slot="segmented-pill"
      className="pointer-events-none absolute inset-0 -z-10 rounded-inner bg-(--segmented-pill) shadow-key"
    />
  );
}

type SegmentedProps = ComponentProps<"nav"> & {
  value: string | null;
  tone?: SegmentedTone;
};

export function Segmented({ value, tone = "card", className, onMouseLeave, ...props }: SegmentedProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const lastPill = useRef<DOMRect | null>(null);

  return (
    <SegmentedContext.Provider value={{ highlighted: hovered ?? value, setHovered, lastPill }}>
      <nav
        data-slot="segmented"
        className={cn(
          "isolate flex h-(--control-h) w-max items-center gap-0.5 rounded-control bg-(--segmented-bg) p-1 shadow-surface ring-1 ring-border ring-inset",
          TONES[tone],
          className,
        )}
        onMouseLeave={(event) => {
          setHovered(null);
          onMouseLeave?.(event);
        }}
        {...props}
      />
    </SegmentedContext.Provider>
  );
}

type SegmentedItemProps = {
  value: string;
  href: string;
  children: ReactNode;
  className?: string;
};

export function SegmentedItem({ value, href, children, className }: SegmentedItemProps) {
  const { highlighted, setHovered } = useSegmented();
  const active = value === highlighted;

  return (
    <Link
      href={href}
      data-slot="segmented-item"
      data-active={active}
      aria-current={active ? "page" : undefined}
      onMouseEnter={() => setHovered(value)}
      className={cn(
        "press-flat relative inline-flex h-9 cursor-pointer items-center rounded-inner px-3.5 font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-halo data-[active=true]:text-foreground",
        className,
      )}
    >
      {active ? <SegmentedPill /> : null}
      <span className="relative z-10">{children}</span>
    </Link>
  );
}

const segmented = { Segmented, SegmentedItem };
export default segmented;
