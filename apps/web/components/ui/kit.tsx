import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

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

/**
 * Editoryal bölüm rengi: yalnızca ince üst kural ve sıra numarası için. Renk dokusu
 * (dolgu, neon çerçeve, renkli rozet) yok — renk bölümün kimliğini söyler, süslemez.
 */
export type EditorialTone = "primary" | "sakura" | "mikan";

const EDITORIAL_TONES: Record<EditorialTone, string> = {
  primary: "var(--primary)",
  sakura: "var(--sakura)",
  mikan: "var(--mikan)",
};

interface SectionBlockProps {
  /** "01", "02"… — rafların gerçek sırası. */
  index: string;
  title: string;
  hint?: string;
  accent?: EditorialTone;
  /** Sağ üstteki bağlantı ("tümünü gör", "akışa git"…). */
  action?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Editoryal bölüm başlığı — tüm sayfalarda tek uygulama.
 *
 * Solda renkli, tabular sıra numarası, yanında tek bir başlık; üstte ince renkli kural.
 * İçerik bileşenleri kendi başlığını çizmez (`header={false}`): aynı başlık iki kez
 * yazılmaz. Kart dokusu yoktur; bloğu kart olmadan da okunur kılan şey ritimdir.
 */
export function SectionBlock({
  index,
  title,
  hint,
  accent = "primary",
  action,
  id,
  className,
  children,
}: SectionBlockProps) {
  const tone = EDITORIAL_TONES[accent];
  return (
    <section
      id={id}
      aria-label={title}
      className={cn("relative flex min-w-0 flex-col gap-3 pt-4", className)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px"
        style={{ backgroundImage: `linear-gradient(90deg, ${tone}, var(--border) 34%, transparent 88%)` }}
      />

      <header className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span
          aria-hidden="true"
          className="text-[0.72rem] font-semibold tabular-nums tracking-[0.06em]"
          style={{ color: tone }}
        >
          {index}
        </span>
        <h2 className="min-w-0 text-[1.12rem] font-semibold tracking-[-0.025em] sm:text-xl">{title}</h2>
        <div className="ml-auto flex items-center gap-3">
          {hint ? <p className="hidden text-xs text-muted-foreground sm:block">{hint}</p> : null}
          {action}
        </div>
      </header>

      <div className="min-w-0">{children}</div>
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
    <Card
      className={cn(
        "gap-0 py-0 ring-1",
        tone === "default" && "bg-card ring-foreground/10",
        tone === "sunken" && "bg-muted/50 ring-foreground/8",
        tone === "accent" && "bg-primary text-primary-foreground ring-primary/20",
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
  tone?: SectionTone;
}

export function SectionHeader({ title, eyebrow, action, className, tone }: SectionHeaderProps) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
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
        <h2 className="mt-0.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">{title}</h2>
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
        "flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-5 py-12 text-center",
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-[1.15rem]" aria-hidden="true" />
      </span>
      <p className="mt-1 text-sm font-semibold">{title}</p>
      {description ? <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p> : null}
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
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed",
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
        "h-auto shrink-0 gap-1 rounded-md px-1.5 py-0.5 text-[0.68rem] font-medium",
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

/** Görsel yoksa baş harf; Image yerine düz `img` değil, çağıran yerde `next/image` kullanılmıyorsa bu yeterli. */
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
    <nav aria-label={label} className="rail gap-0 border-b border-border">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "press relative flex h-11 shrink-0 items-center px-3 text-sm first:pl-0",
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
