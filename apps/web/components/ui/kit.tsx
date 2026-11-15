import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";

/* ---------------------------------------------------------------------------
   Sayfa yapı taşları — tüm sayfalar aynı hiyerarşiyi kullanır:
   başlık (etiket + başlık + açıklama + eylemler) → bölüm → panel/liste.
   Sunucu bileşenleridir; durum tutmazlar.
   --------------------------------------------------------------------------- */

interface PageHeaderProps {
  title: string;
  /** Başlığın üstünde küçük yön etiketi (ör. "Katalog", "Topluluk"). */
  eyebrow?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="mt-1 text-[1.6rem] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[2rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

interface PanelProps extends ComponentProps<"div"> {
  /** Vurgulu yüzey: sayfanın ana bloğu (ör. form). */
  tone?: "default" | "sunken" | "accent";
  padded?: boolean;
}

export function Panel({ className, tone = "default", padded = true, ...rest }: PanelProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border",
        tone === "default" && "border-line bg-surface",
        tone === "sunken" && "border-line bg-surface-2/60",
        tone === "accent" && "border-transparent bg-accent-soft",
        padded && "p-4 sm:p-5",
        className,
      )}
      {...rest}
    />
  );
}

interface SectionHeaderProps {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({ title, eyebrow, action, className }: SectionHeaderProps) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2 className="mt-0.5 text-base font-semibold sm:text-[1.05rem]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";
/* Düz renkler: degrade yok. Birincil eylem tek bir yerde parlar. */
const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-surface-2",
  ghost: "text-accent hover:bg-accent-soft",
};
const BUTTON_SIZES = { sm: "h-8 px-3 text-[0.82rem]", md: "h-10 px-4 text-sm", lg: "h-11 px-5 text-sm" } as const;

interface ButtonLinkProps {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
  icon?: LucideIcon;
}

export function ButtonLink({ href, children, variant = "primary", size = "md", className, icon: Icon }: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[var(--radius-field)] font-semibold",
        "transition-colors duration-150 active:scale-[0.995]",
        BUTTON_STYLES[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
      {children}
    </Link>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line px-5 py-10 text-center",
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-[var(--radius-field)] bg-surface-2 text-muted">
        <Icon className="size-[1.15rem]" aria-hidden="true" />
      </span>
      <p className="mt-1 text-sm font-semibold">{title}</p>
      {description ? <p className="max-w-sm text-sm leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

const CALLOUT_TONES = {
  info: "border-line bg-surface text-muted",
  danger: "border-danger/35 bg-danger/10 text-danger",
  success: "border-success/35 bg-success/10 text-success",
} as const;

interface CalloutProps {
  children: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof CALLOUT_TONES;
  className?: string;
}

/** Satır içi açıklama/uyarı şeridi: hata, bilgi ve başarı durumları aynı dili kullanır. */
export function Callout({ children, icon: Icon, tone = "info", className }: CalloutProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-[var(--radius-field)] border px-3.5 py-3 text-sm leading-relaxed",
        CALLOUT_TONES[tone],
        className,
      )}
    >
      {Icon ? <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

interface BadgeProps {
  children: ReactNode;
  tone?: "neutral" | "accent" | "success" | "danger";
  className?: string;
}

export function Badge({ children, tone = "neutral", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[0.375rem] px-2 py-0.5 text-[0.7rem] font-medium",
        tone === "neutral" && "bg-surface-2 text-muted",
        tone === "accent" && "bg-accent-soft text-accent",
        tone === "success" && "bg-success/15 text-success",
        tone === "danger" && "bg-danger/15 text-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const AVATAR_SIZES = { sm: "size-8 text-xs", md: "size-11 text-sm", lg: "size-16 text-lg" } as const;

/** Görsel yoksa baş harf; Image yerine düz `img` değil, çağıran yerde `next/image` kullanılmıyorsa bu yeterli. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 font-semibold text-muted ring-1 ring-line",
        AVATAR_SIZES[size],
        className,
      )}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- profil görselleri 48px'e kadar; next/image yerine hafif img
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

interface StatProps {
  value: ReactNode;
  label: string;
  className?: string;
}

export function Stat({ value, label, className }: StatProps) {
  return (
    <div className={cn("text-center", className)}>
      <p className="text-2xl font-semibold tabular-nums sm:text-[1.6rem]">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </div>
  );
}

interface TabsNavProps {
  items: readonly { href: string; label: string; active: boolean }[];
  label: string;
}

/**
 * Bağlantı tabanlı sekmeler (JS yok, sayfa yenilenir; sunucu tarafı süzgeçlerle uyumlu).
 * Kapsül yerine alt çizgi: sekmeler birbirinden ayrışır, sayfa daha az "düğme" taşır.
 */
export function TabsNav({ items, label }: TabsNavProps) {
  return (
    <nav aria-label={label} className="rail -mx-4 gap-0 border-b border-line px-4 sm:-mx-5 sm:px-5">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "relative flex h-10 shrink-0 items-center px-3 text-sm transition-colors first:pl-0",
            item.active ? "font-semibold text-fg" : "font-medium text-muted hover:text-fg",
          )}
        >
          {item.label}
          {item.active ? (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" aria-hidden="true" />
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
