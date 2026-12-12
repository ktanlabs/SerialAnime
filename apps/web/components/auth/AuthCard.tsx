import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BrandMark } from "@/components/brand/BrandMark";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Giriş/kayıt iskeleti — sade tek kolon.
 *
 * Sayfa zemininde ortalanmış tek kart: marka üstte, başlık ve form altta.
 * Pazarlama kolonu, kapak duvarı ve süs yoktur. Form alanları gömük alan
 * dilini kullanır; dokunma hedefleri 44 px'in altına inmez.
 */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)]"
      />

      <header className="relative z-10 flex items-center justify-between px-(--page-gutter) py-4 sm:px-8">
        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="press-flat inline-flex h-9 items-center rounded-control text-[0.8125rem] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Ana sayfa
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-(--page-gutter) pb-12 pt-2">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center text-center">
            <BrandMark className="size-14" />
            <h1 className="mt-4 font-secondary text-2xl font-bold tracking-[-0.03em] text-balance sm:text-[1.75rem]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-muted-foreground text-pretty">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="mt-6 rounded-surface border border-border bg-card p-4 shadow-surface sm:p-5">{children}</div>

          {footer ? (
            <div className="pt-5 text-center text-sm text-muted-foreground">{footer}</div>
          ) : null}

          <p className="pt-8 text-center text-[0.7rem] leading-relaxed text-muted-foreground">
            © {new Date().getFullYear()} SerialAnime · bir Ktan Labs ürünü
          </p>
        </div>
      </main>
    </div>
  );
}
