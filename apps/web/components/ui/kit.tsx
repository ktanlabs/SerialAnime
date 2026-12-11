import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { BlurReveal } from "@/components/motion/BlurReveal";

/* ---------------------------------------------------------------------------
   Sayfa yapı taşları — Unbound dili.

   Ritim: sayfa kolonu (Page) → başlık (PageHeader) → bölüm (Section/SectionBlock)
   → yüzey (Panel). Tipografi tek ölçekten gelir; derinliği gölge ve ince çizgi
   kurar. Bileşenler sunucudur, durum tutmazlar.
   --------------------------------------------------------------------------- */

interface PageProps {
  children: ReactNode;
  className?: string;
  /** İçerik genişliği: form/okuma sayfaları `narrow`, panolar `wide`. */
  width?: "default" | "wide" | "narrow";
}

const PAGE_WIDTHS = {
  narrow: "max-w-3xl",
  default: "max-w-5xl",
  wide: "max-w-[84rem]",
} as const;

export function Page({ children, className, width = "default" }: PageProps) {
  return (
    <div
      className={cn(
        "page-frame relative flex min-w-0 flex-col gap-5 py-6 sm:gap-7 sm:py-10",
        PAGE_WIDTHS[width],
        className,
      )}
    >
      {children}
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  /** Başlığın üstünde küçük yön etiketi (ör. "Katalog", "Topluluk"). */
  eyebrow?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/**
 * Sayfa başlığı — Unbound'ın PageHeader'ı: başlık kelime kelime girer,
 * açıklama tek sütun genişliğinde kalır, eylemler sağa yaslanır.
 */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "mb-2 flex flex-wrap items-end justify-between gap-4",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow ? <p className="kicker">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-[1.75rem]">
          <BlurReveal text={title} />
        </h1>
        {description ? (
          <p className="max-w-[58ch] text-[0.9375rem] text-muted-foreground text-pretty">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

type SectionTone = "accent" | "success" | "mikan" | "sakura";

interface SectionProps {
  title?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  /** Kaydırınca yumuşak açılış. */
  reveal?: boolean;
  /** Bölümün kimlik rengi: etiketin önünde nokta. */
  tone?: SectionTone;
}

/** Başlık + içerik: sayfa içindeki her blok bu ritmi kullanır. */
export function Section({ title, eyebrow, action, children, className, id, reveal = false, tone }: SectionProps) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn("flex min-w-0 flex-col gap-4", reveal && "reveal", className)}
    >
      {title || action ? (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="kicker flex items-center gap-2">
                {tone ? (
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--${tone})` }}
                    aria-hidden="true"
                  />
                ) : null}
                {eyebrow}
              </p>
            ) : null}
            {title ? <h2 className="screen-head mt-1">{title}</h2> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

interface SectionBlockProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
  reveal?: boolean;
}

/** Raf başlığı: başlık, yanında sakin açıklama, aynı satırda "tümünü gör". */
export function SectionBlock({
  title,
  hint,
  action,
  id,
  className,
  children,
  reveal = true,
}: SectionBlockProps) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn("flex min-w-0 flex-col gap-4", reveal && "reveal", className)}
    >
      <header className="flex flex-nowrap items-center justify-between gap-3 sm:items-end sm:gap-x-4">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="screen-head min-w-0">{title}</h2>
          {/* Mobilde açıklama başlıkla yarışmaz: tek satır başlık + eylem kalır. */}
          {hint ? <p className="hidden text-sm text-muted-foreground sm:block">{hint}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>

      <div className="min-w-0">{children}</div>
    </section>
  );
}

interface SplitLayoutProps {
  children: ReactNode;
  aside: ReactNode;
  asideWidth?: string;
  className?: string;
  asideFirstOnMobile?: boolean;
}

export function SplitLayout({
  children,
  aside,
  asideWidth = "20rem",
  className,
  asideFirstOnMobile = false,
}: SplitLayoutProps) {
  return (
    <div
      className={cn("grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_var(--aside-w)] lg:gap-8", className)}
      style={{ "--aside-w": asideWidth } as CSSProperties}
    >
      <div className={cn("flex min-w-0 flex-col gap-6", asideFirstOnMobile && "order-2 lg:order-1")}>
        {children}
      </div>
      <aside
        className={cn(
          "flex min-w-0 flex-col gap-4",
          asideFirstOnMobile && "order-1 lg:order-2 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]",
        )}
        aria-label="Yan panel"
      >
        {aside}
      </aside>
    </div>
  );
}

interface PanelProps extends ComponentProps<"div"> {
  /** Yüzey tonu: varsayılan kart, `sunken` gömük, `accent` marka dolgusu. */
  tone?: "default" | "sunken" | "accent";
  padded?: boolean;
}

export function Panel({ className, tone = "default", padded = true, ...rest }: PanelProps) {
  return (
    <div
      className={cn(
        "rounded-surface",
        tone === "default" && "border bg-card shadow-surface",
        tone === "sunken" && "border border-border bg-secondary",
        tone === "accent" && "bg-primary text-primary-foreground",
        padded && "p-(--card-pad)",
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
  tone?: SectionTone;
}

export function SectionHeader({ title, eyebrow, action, className, tone }: SectionHeaderProps) {
  return (
    <div className={cn("flex flex-nowrap items-center justify-between gap-3 sm:items-end", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="kicker flex items-center gap-2">
            {tone ? (
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: `var(--${tone})` }}
                aria-hidden="true"
              />
            ) : null}
            {eyebrow}
          </p>
        ) : null}
        <h2 className="screen-head mt-1">{title}</h2>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";
const BUTTON_STYLES: Record<ButtonVariant, "default" | "outline" | "ghost"> = {
  primary: "default",
  secondary: "outline",
  ghost: "ghost",
};
const BUTTON_SIZES = { sm: "sm", md: "default", lg: "lg" } as const;

interface ButtonLinkProps {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
  icon?: LucideIcon;
  download?: string | boolean;
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className,
  icon: Icon,
  download,
}: ButtonLinkProps) {
  const classes = cn(
    buttonVariants({ variant: BUTTON_STYLES[variant], size: BUTTON_SIZES[size] }),
    className,
  );

  if (download !== undefined) {
    return (
      <a href={href} download={download} className={classes}>
        {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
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
    <Empty className={cn("border-border bg-card/40", className)}>
      <EmptyHeader>
        <EmptyMedia>
          <Icon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

const CALLOUT_TONES = {
  info: "border-border bg-secondary text-muted-foreground",
  danger: "border-destructive/35 bg-destructive/10 text-destructive",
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
        "flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-sm leading-relaxed",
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
        "inline-flex h-5.5 shrink-0 items-center gap-1 rounded-item px-1.5 text-[0.72rem] font-medium whitespace-nowrap",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
        tone === "accent" && "bg-primary text-primary-foreground",
        tone === "success" && "bg-success/15 text-success",
        tone === "danger" && "bg-destructive/15 text-destructive",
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

/** Görsel yoksa baş harf; halka avatarı yüzeyden ayırır. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-semibold text-muted-foreground ring-1 ring-border",
        AVATAR_SIZES[size],
        className,
      )}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- profil görselleri 64px'e kadar; next/image yerine hafif img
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
      <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

interface TabsNavProps {
  items: readonly { href: string; label: string; active: boolean }[];
  label: string;
}

/** Bağlantı tabanlı sekmeler (JS yok; sunucu tarafı süzgeçlerle uyumlu). */
export function TabsNav({ items, label }: TabsNavProps) {
  return (
    <nav aria-label={label} className="rail hide-scrollbar gap-1.5 pb-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className="chip"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
