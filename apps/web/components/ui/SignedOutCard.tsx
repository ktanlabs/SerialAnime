import { Check, LogIn } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/kit";

interface SignedOutCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Giriş yapınca açılan somut kazanımlar (en fazla 3 madde). */
  bullets?: readonly string[];
  /** Giriş/kayıt sonrası dönülecek adres. */
  next?: string;
}

/**
 * Girişsiz ziyaretçi kartı: tüm sayfalarda aynı dil (neden giriş yapmalı + iki eylem).
 * Sunucu bileşenidir; oturum kararı sayfada verilir.
 */
export function SignedOutCard({ icon: Icon, title, description, bullets, next }: SignedOutCardProps) {
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card"
    >
      <div className="accent-gradient h-1.5 w-full" aria-hidden="true" />
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden="true">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </div>
        </div>

        {bullets && bullets.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2 text-sm">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success/15 text-success" aria-hidden="true">
                  <Check className="size-3" />
                </span>
                <span className="text-fg/90">{bullet}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/kayit${suffix}`} size="sm">
            Hesap oluştur
          </ButtonLink>
          <ButtonLink href={`/giris${suffix}`} size="sm" variant="secondary" icon={LogIn}>
            Giriş yap
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
