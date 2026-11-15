import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

/* ---------------------------------------------------------------------------
   Sayfa yapı taşları.

   Her sayfa aynı ritmi izler: sayfa kabuğu (Page) → başlık (PageHeader) →
   bölümler (Section) → ana/yan sütun (SplitLayout). Böylece sayfalar arasında
   boşluk, hiyerarşi ve genişlik tutarlı kalır; her sayfa kendi ölçüsünü
   uydurmaz. Sunucu bileşenleridir; durum tutmazlar.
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
  wide: "max-w-[80rem]",
} as const;

export function Page({ children, className, width = "default" }: PageProps) {
  return (
    <div className={cn("mx-auto flex w-full min-w-0 flex-col gap-6 py-5 sm:gap-8 sm:py-7", PAGE_WIDTHS[width], className)}>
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

export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="mt-1.5 text-[1.75rem] leading-[1.06] font-semibold tracking-[-0.035em] text-balance sm:text-[2.25rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2.5 max-w-xl text-[0.9rem] leading-relaxed text-muted-foreground text-pretty sm:text-sm">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Bölüm kimlik renkleri: her blok kendi rengiyle işaretlenir, tema değişmez. */
type SectionTone = "accent" | "success" | "mikan" | "sakura";

interface SectionProps {
  title?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  /** Kaydırınca yumuşak açılış (ana içerik blokları için). */
  reveal?: boolean;
  /** Bölümün kimlik rengi: etikette nokta, üstte ince renkli çizgi. */
  tone?: SectionTone;
}

/** Başlık + içerik: sayfa içindeki her blok bu ritmi kullanır. */
export function Section({ title, eyebrow, action, children, className, id, reveal = false, tone }: SectionProps) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn("flex min-w-0 flex-col gap-3", reveal && "reveal", className)}
    >
      {title || action ? (
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="eyebrow flex items-center gap-1.5">
                {tone ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--${tone})` }}
                    aria-hidden="true"
                  />
                ) : null}
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2 className="mt-0.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">{title}</h2>
            ) : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Bölümler arası ince renkli ayraç: blokların nerede başladığını renkle belli eder. */
export function SectionRule({ tone = "accent" }: { tone?: SectionTone }) {
  return (
    <div
      aria-hidden="true"
      className="h-px w-full"
      style={{
        backgroundImage: `linear-gradient(to right, var(--${tone}) 0%, var(--line) 42%, transparent 100%)`,
        opacity: 0.55,
      }}
    />
  );
}

interface SplitLayoutProps {
  children: ReactNode;
  aside: ReactNode;
  /** Yan sütun genişliği (lg ve üstü). */
  asideWidth?: string;
  className?: string;
  /** Mobilde yan sütun içerikten önce gelsin mi? */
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
      // Sabit genişlikli yan sütun: lg'de iki kolon, altında tek kolon.
      style={{ "--aside-w": asideWidth } as CSSProperties}
    >
      <div className={cn("flex min-w-0 flex-col gap-6", asideFirstOnMobile && "order-2 lg:order-1")}>{children}</div>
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
/* Sınıflar shadcn/ui button varyantlarından gelir: tek kaynak, aynı ölçek. */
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
}

export function ButtonLink({ href, children, variant = "primary", size = "md", className, icon: Icon }: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(buttonVariants({ variant: BUTTON_STYLES[variant], size: BUTTON_SIZES[size] }), "font-semibold", className)}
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
        "flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line px-5 py-12 text-center",
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-[var(--radius-field)] bg-surface-2 text-muted-foreground">
        <Icon className="size-[1.15rem]" aria-hidden="true" />
      </span>
      <p className="mt-1 text-sm font-semibold">{title}</p>
      {description ? <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

const CALLOUT_TONES = {
  info: "border-line bg-surface text-muted-foreground",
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
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.7rem] font-medium",
        tone === "neutral" && "bg-muted text-muted-foreground",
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

/** Görsel yoksa baş harf; Image yerine düz `img` değil, çağıran yerde `next/image` kullanılmıyorsa bu yeterli. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 font-semibold text-muted-foreground ring-1 ring-line",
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
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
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
    <nav aria-label={label} className="rail -mx-3 gap-0 border-b border-line px-3 sm:-mx-5 sm:px-5">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "press relative flex h-11 shrink-0 items-center px-3 text-sm first:pl-0",
            item.active ? "font-semibold text-fg" : "font-medium text-muted-foreground hover:text-fg",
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
