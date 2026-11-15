"use client";

import { cn } from "@/lib/core/cn";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Görünür etiket; satır başlığı ayrı veriliyorsa `sr-only` olarak da kullanılabilir. */
  label: string;
  disabled?: boolean;
  className?: string;
}

/** Anahtar (switch): 48×28 px, klavye ve ekran okuyucu uyumlu. */
export function Switch({ checked, onChange, label, disabled, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50",
        checked ? "border-transparent bg-primary" : "border-border bg-secondary",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block size-5 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}
