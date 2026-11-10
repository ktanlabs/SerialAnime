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
        "relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50",
        checked ? "border-transparent bg-accent" : "border-line bg-surface-3",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0.5 size-6 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[1.375rem]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}
