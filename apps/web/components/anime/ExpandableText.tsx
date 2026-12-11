"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/core/cn";

/** Uzun özet: dar ve kısa durur, "Devamını Oku" ile açılır. */
export function ExpandableText({
  text,
  lines = 3,
  className,
}: {
  text: string;
  /** Kapalıyken gösterilen satır sayısı. */
  lines?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("max-w-[52ch]", className)}>
      <p
        className={cn(
          "text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty",
          !open && (lines === 3 ? "line-clamp-3" : lines === 4 ? "line-clamp-4" : "line-clamp-3"),
        )}
      >
        {text}
      </p>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="press-flat mt-1.5 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-primary"
      >
        {open ? "Daha az göster" : "Devamını Oku"}
        <ChevronDown
          className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
