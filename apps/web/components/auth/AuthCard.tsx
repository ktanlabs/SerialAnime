import Link from "next/link";
import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Giriş/kayıt ekranlarının ortak, çubuksuz tam ekran iskeleti. */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <Link href="/" className="inline-flex w-fit items-center gap-2 rounded-md" aria-label="SerialAnime ana sayfa">
        <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="var(--accent)" />
          <path
            d="M8 9.5A2.5 2.5 0 0 1 10.5 7h11A2.5 2.5 0 0 1 24 9.5v8a2.5 2.5 0 0 1-2.5 2.5H15l-4.5 4v-4h0A2.5 2.5 0 0 1 8 17.5z"
            fill="var(--accent-fg)"
          />
          <path d="M14 11.2v5.6l4.6-2.8z" fill="var(--accent)" />
        </svg>
        <span className="font-display text-xl font-bold tracking-tight">SerialAnime</span>
      </Link>

      <h1 className="mt-10 font-display text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle ? <p className="mt-2 text-muted">{subtitle}</p> : null}

      <div className="mt-6">{children}</div>

      {footer ? <div className="mt-auto pt-8 text-center text-sm text-muted">{footer}</div> : null}
    </div>
  );
}
