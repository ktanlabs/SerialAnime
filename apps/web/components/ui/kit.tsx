import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

/* ---------------------------------------------------------------------------
   Sayfa yapı taşları — sinematik sürüm.

   Yayın platformu ritmi: sayfa (Page) → dev başlık (PageHeader) → raflar
   (SectionBlock) → yüzeyler (Panel). Başlıklar afiş tipografisiyle, gövde metni
   sakin; renk yalnızca vurgu ve durum için. Sunucu bileşenleridir, durum tutmazlar.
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
        "mx-auto flex w-full min-w-0 flex-col gap-4 py-3.5 sm:gap-7 sm:py-8",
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
 * Sayfa başlığı — yayın platformu künyesi.
 *
 * Etiket ince bir vurgu çubuğuyla açılır, başlık ekranın en büyük tipografisidir,
 * açıklama tek sütun genişliğinde kalır. Eylemler mobilde başlığın altına iner;
 * hiçbir düğme başlığı sıkıştırmaz.
 */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="flex items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-[0.68rem] sm:tracking-[0.24em]">
            <span className="h-3 w-[3px] shrink-0 rounded-full bg-sakura" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="display-title mt-1.5 text-[1.6rem] leading-[1.05] sm:mt-2 sm:text-[2.35rem]">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-[0.86rem] leading-relaxed text-muted-foreground text-pretty sm:mt-2.5 sm:text-[0.95rem]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">{actions}</div>
      ) : null}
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
      className={cn("flex min-w-0 flex-col gap-2.5 sm:gap-3", reveal && "reveal", className)}
    >
      {title || action ? (
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="flex items-center gap-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:text-[0.66rem] sm:tracking-[0.2em]">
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
              <h2 className="mt-1 text-[1.05rem] font-semibold tracking-[-0.03em] sm:text-[1.35rem]">
                {title}
              </h2>
            ) : null}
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
  /** Sağ üstteki bağlantı ("tümünü gör", "akışa git"…). */
  action?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
  /** Kaydırmayla yumuşak açılış; raflar varsayılan olarak açılır. */
  reveal?: boolean;
}

/**
 * Raf başlığı — yayın platformu düzeni.
 *
 * Büyük ve sıkı başlık, yanında sakin bir açıklama, aynı satırda "tümünü gör".
 * İçerik bileşenleri kendi başlığını çizmez (`header={false}`): aynı başlık iki
 * kez yazılmaz.
 */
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
      className={cn("flex min-w-0 flex-col gap-2.5 sm:gap-3", reveal && "reveal", className)}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5 sm:gap-x-3">
          <h2 className="text-[1.1rem] font-semibold tracking-[-0.035em] sm:text-[1.45rem]">{title}</h2>
          {hint ? (
            <p className="text-[0.7rem] text-muted-foreground sm:text-[0.8rem]">{hint}</p>
          ) : null}
        </div>
        {action}
      </header>

      <div className="min-w-0">{children}</div>
    </section>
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
    <Card
      className={cn(
        "gap-0 rounded-[var(--radius-card)] py-0 ring-1 ring-foreground/10",
        tone === "default" && "bg-card",
        tone === "sunken" && "bg-muted/40 ring-foreground/8",
        tone === "accent" && "bg-primary text-primary-foreground ring-primary/25",
        padded && "p-3.5 sm:p-5",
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
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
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
        <h2 className="mt-1 text-[1.05rem] font-semibold tracking-[-0.03em] sm:text-[1.3rem]">{title}</h2>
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
  /** Dosya indirmesi: verilirse bağlantı `<a download>` olarak çizilir (istemci yönlendirmesi yok). */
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
    "font-semibold",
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
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border bg-card/50 px-4 py-8 text-center sm:px-5 sm:py-14",
        className,
      )}
    >
      <span className="grid size-14 place-items-center rounded-full bg-muted/70 text-muted-foreground ring-1 ring-foreground/8">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-2 text-base font-semibold">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

const CALLOUT_TONES = {
  info: "border-border bg-card text-muted-foreground",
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
        "flex items-start gap-2.5 rounded-[var(--radius-field)] border px-3.5 py-2.5 text-sm leading-relaxed",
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
    <UiBadge
      variant={tone === "accent" ? "default" : tone === "danger" ? "destructive" : "secondary"}
      className={cn(
        "h-auto shrink-0 gap-1 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[0.68rem] font-medium",
        tone === "success" && "text-success",
        className,
      )}
    >
      {children}
    </UiBadge>
  );
}

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const AVATAR_SIZES = { sm: "size-8 text-xs", md: "size-11 text-sm", lg: "size-16 text-lg" } as const;

/** Görsel yoksa baş harf; halka, avatarı yüzeyden ayırır. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-semibold text-muted-foreground ring-1 ring-foreground/10",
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
      <p className="text-xl font-semibold tabular-nums sm:text-[1.6rem]">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

interface TabsNavProps {
  items: readonly { href: string; label: string; active: boolean }[];
  label: string;
}

/**
 * Bağlantı tabanlı sekmeler (JS yok; sunucu tarafı süzgeçlerle uyumlu).
 * Kapsül yerine alt çizgi: sekmeler birbirinden ayrışır, sayfa daha az "düğme" taşır.
 */
export function TabsNav({ items, label }: TabsNavProps) {
  return (
    <nav aria-label={label} className="rail gap-0 border-b border-border">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "press relative flex h-10 shrink-0 items-center px-3 text-[0.84rem] first:pl-0 sm:h-11 sm:text-sm",
            item.active ? "font-semibold text-foreground" : "font-medium text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
          {item.active ? (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden="true" />
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
