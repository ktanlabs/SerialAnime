import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/core/cn";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Ekran okuyucu için zorunlu etiket. */
  label: string;
  children: ReactNode;
}

/** 44×44 px dokunma hedefi (WCAG 2.2 AA). */
export function IconButton({ label, children, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        "relative grid size-11 shrink-0 place-items-center rounded-control text-foreground",
        "transition-colors hover:bg-muted active:bg-muted",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
