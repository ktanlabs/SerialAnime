import type { ComponentProps } from "react";
import { cn } from "@/lib/core/cn";

/** Klavye tuşu — kısayolun basılabilir olduğunu hissettiren kabartma. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-6 min-w-6 shrink-0 items-center justify-center gap-0.5 rounded-item bg-accent px-1.5 font-sans text-[11px] font-medium leading-none text-muted-foreground shadow-key select-none",
        className,
      )}
      {...props}
    />
  );
}

export default Kbd;
