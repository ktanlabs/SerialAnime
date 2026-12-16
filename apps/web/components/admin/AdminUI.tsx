import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/core/cn";

/** Yonetim panelinin ortak yuzey dili: koyu sidebar, ince cizgili kartlar, tek vurgu rengi. */

export const adminInputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-base text-foreground outline-none transition placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-60";

export const adminTextareaClass =
  "w-full resize-y rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed text-foreground outline-none transition placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-60";

export const adminLabelClass = "flex flex-col gap-1.5 text-sm font-semibold text-foreground";

export const adminHintClass = "text-xs font-normal leading-relaxed text-muted-foreground";

type ButtonTone = "primary" | "secondary" | "ghost" | "danger" | "soft";

export function adminButtonClass(tone: ButtonTone = "secondary", size: "sm" | "md" = "md"): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
    size === "sm" ? "h-9 px-3" : "h-11 px-4",
    tone === "primary" && "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:translate-y-px",
    tone === "secondary" && "border border-border bg-card text-foreground hover:bg-accent active:translate-y-px",
    tone === "ghost" && "text-muted-foreground hover:bg-accent hover:text-foreground",
    tone === "soft" && "bg-primary/10 text-primary hover:bg-primary/15",
    tone === "danger" && "border border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/15",
  );
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon: Icon,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <header className="relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_oklch(0_0_0/0.04),0_12px_32px_-24px_oklch(0_0_0/0.35)] sm:p-5">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(95% 130% at 100% 0%, color-mix(in oklab, var(--primary) 13%, transparent), transparent 62%)" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-10 -top-16 size-40 rounded-full opacity-40"
        style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 22%, transparent), transparent 70%)" }}
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          {Icon ? (
            <span className="mt-0.5 hidden size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 sm:grid">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            {eyebrow ? (
              <p className="mb-1.5 flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-primary">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {eyebrow}
              </p>
            ) : null}
            <h1 className="text-2xl font-bold tracking-[-0.035em] text-balance sm:text-[1.9rem]">{title}</h1>
            {description ? (
              <p className="mt-1.5 max-w-[64ch] text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function AdminCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  padded = true,
  className,
  tone = "default",
}: {
  title?: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  padded?: boolean;
  className?: string;
  tone?: "default" | "danger" | "accent";
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_oklch(0_0_0/0.04),0_12px_32px_-24px_oklch(0_0_0/0.35)]",
        tone === "danger" && "border-destructive/25",
        tone === "accent" && "border-primary/25",
        className,
      )}
    >
      {title ? (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 bg-secondary/30 px-4 py-3.5 sm:px-5">
          {Icon ? (
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl border border-border/70 bg-card shadow-sm",
                tone === "danger" ? "text-destructive" : "text-primary",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 className="text-[0.95rem] font-bold tracking-[-0.015em]">{title}</h2>
            {description ? (
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div> : null}
        </header>
      ) : null}
      <div className={padded ? "p-4 sm:p-5" : undefined}>{children}</div>
    </section>
  );
}

type StatTone = "primary" | "success" | "warning" | "danger" | "sky" | "violet";

const STAT_TONES: Record<StatTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  warning: "bg-amber-500/14 text-amber-600 dark:text-amber-400",
  danger: "bg-destructive/12 text-destructive",
  sky: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  violet: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  href,
}: {
  label: string;
  value: string | number | null;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: StatTone;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.78rem] font-semibold text-muted-foreground">{label}</p>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", STAT_TONES[tone])}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-[1.7rem] font-bold leading-none tracking-[-0.04em] tabular-nums">
        {value === null ? "—" : typeof value === "number" ? value.toLocaleString("tr-TR") : value}
      </p>
      {hint ? <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </>
  );

  const className =
    "group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_oklch(0_0_0/0.04),0_12px_32px_-26px_oklch(0_0_0/0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_1px_2px_oklch(0_0_0/0.04),0_16px_36px_-22px_oklch(0_0_0/0.4)] sm:p-5";

  return href ? (
    <Link href={href} className={cn(className, "focus-visible:ring-2 focus-visible:ring-ring")}>
      {body}
      <ArrowUpRight className="absolute right-3 bottom-3 size-3.5 text-muted-foreground opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

type BadgeTone = "neutral" | "primary" | "success" | "danger" | "warning" | "sky";

export function AdminBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-lg px-2 text-[0.7rem] font-bold leading-none",
        tone === "neutral" && "bg-secondary text-muted-foreground",
        tone === "primary" && "bg-primary/12 text-primary",
        tone === "success" && "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        tone === "danger" && "bg-destructive/12 text-destructive",
        tone === "warning" && "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        tone === "sky" && "bg-sky-500/12 text-sky-600 dark:text-sky-400",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function AdminEmpty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/20 px-6 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-bold">{title}</p>
      {description ? <p className="max-w-[42ch] text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function AdminAlert({
  tone = "info",
  children,
  className,
  ...rest
}: ComponentProps<"div"> & { tone?: "info" | "success" | "danger" | "warning" }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed",
        tone === "info" && "border-primary/25 bg-primary/8 text-foreground",
        tone === "success" && "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        tone === "danger" && "border-destructive/25 bg-destructive/10 text-destructive",
        tone === "warning" && "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function AdminMeter({ value, max, tone = "primary" }: { value: number; max: number; tone?: StatTone }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const bar: Record<StatTone, string> = {
    primary: "bg-primary",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-destructive",
    sky: "bg-sky-500",
    violet: "bg-violet-500",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className={cn("h-full rounded-full transition-[width] duration-500", bar[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
