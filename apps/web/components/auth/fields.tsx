"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { STRENGTH_LABELS, type StrengthScore } from "@serialanime/shared";
import type { PwnedState } from "@/lib/auth/auth-hooks";
import { cn } from "@/lib/core/cn";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.8rem] font-semibold text-muted-foreground">
        {label}
      </label>
      {children}
      <div id={`${id}-message`} aria-live="polite" className="min-h-5 text-sm">
        {error ? <p className="text-destructive">{error}</p> : hint ? <p className="text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

/*
 * Alanlar çerçeve değil dolgu ile ayrılır (yayın platformu dili): odaklandığında ince marka
 * halkası belirir. Yazı 16 px'in altına inmez — iOS alanı büyütüp sayfayı kaydırmasın.
 */
const INPUT_CLASS =
  "h-12 w-full rounded-md bg-muted/50 px-4 text-base text-foreground outline-none ring-1 ring-transparent transition-colors placeholder:text-muted-foreground hover:bg-muted/70 focus:bg-muted/70 focus:ring-primary aria-[invalid=true]:ring-destructive disabled:opacity-60";

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "date";
  name?: string;
  autoComplete?: string;
  inputMode?: "text" | "email" | "numeric" | "search";
  enterKeyHint?: "next" | "done" | "go" | "send";
  placeholder?: string;
  maxLength?: number;
  min?: string;
  max?: string;
  disabled?: boolean;
  error?: string | undefined;
  hint?: ReactNode;
  autoFocus?: boolean;
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  error,
  hint,
  ...rest
}: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-message`}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={INPUT_CLASS}
        {...rest}
      />
    </FieldShell>
  );
}

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  name?: string;
  enterKeyHint?: "next" | "done" | "go";
  disabled?: boolean;
  error?: string | undefined;
  hint?: ReactNode;
  autoFocus?: boolean;
}

/** Yapıştırma serbest; göster/gizle düğmesi 44 px dokunma hedefidir. */
export function PasswordField({ label, value, onChange, error, hint, ...rest }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-message`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn(INPUT_CLASS, "pr-14")}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </div>
    </FieldShell>
  );
}

const SEGMENT_COLORS = ["bg-destructive", "bg-destructive", "bg-mikan", "bg-success", "bg-success"] as const;

interface PasswordStrengthProps {
  score: StrengthScore;
  pwned: PwnedState;
  visible: boolean;
}

export function PasswordStrength({ score, pwned, visible }: PasswordStrengthProps) {
  if (!visible) return null;

  const filled = score === 0 ? 1 : score;
  return (
    <div className="-mt-2 mb-1 flex flex-col gap-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn("h-1.5 flex-1 rounded-full", segment <= filled ? SEGMENT_COLORS[score] : "bg-border")}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Şifre gücü: <span className="font-semibold text-foreground">{STRENGTH_LABELS[score]}</span>
      </p>
      {pwned === "checking" ? <p className="text-sm text-muted-foreground">Veri sızıntıları kontrol ediliyor…</p> : null}
      {pwned === "safe" ? <p className="text-sm text-success">Bu şifre bilinen sızıntılarda görülmedi.</p> : null}
      {pwned === "pwned" ? (
        <p className="text-sm text-destructive">Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.</p>
      ) : null}
      {pwned === "unknown" ? (
        <p className="text-sm text-muted-foreground">Sızıntı kontrolü şu an yapılamadı; kayıt sırasında sunucu yine kontrol eder.</p>
      ) : null}
    </div>
  );
}

interface PrimaryButtonProps {
  children: ReactNode;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
  variant?: "primary" | "secondary";
}

export function ActionButton({ children, disabled, type = "submit", onClick, variant = "primary" }: PrimaryButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "h-12 w-full rounded-md px-6 font-semibold transition-colors duration-150 disabled:opacity-50",
        variant === "primary"
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-muted text-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
