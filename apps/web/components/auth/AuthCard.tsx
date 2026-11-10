import Link from "next/link";
import type { ReactNode } from "react";
import { ListVideo, Play, Users } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

const HIGHLIGHTS = [
  { icon: Play, title: "Reklamsız oynatıcı", text: "Kaldığın saniyeden devam et, bölümü kaçırma." },
  { icon: ListVideo, title: "Kişisel listeler", text: "İzlediklerini, planlarını ve favorilerini topla." },
  { icon: Users, title: "Gerçek topluluk", text: "Takip et, tartış, aynı anda bölüm izle." },
];

/**
 * Giriş/kayıt ekranlarının ortak iskeleti: geniş ekranda marka paneli + form,
 * mobilde tek kolon akış. Çubuklar (üst/alt) bu sayfalarda gizlenir.
 */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Marka paneli — yalnızca geniş ekran */}
      <aside className="relative hidden overflow-hidden border-r border-line lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="accent-gradient absolute inset-0 -z-10 opacity-90" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_10%_0%,oklch(1_0_0/0.22),transparent_60%)]" aria-hidden="true" />

        <Link href="/" className="inline-flex w-fit items-center gap-2.5 text-[var(--accent-fg)]" aria-label="SerialAnime ana sayfa">
          <span className="grid size-10 place-items-center rounded-xl bg-white/20 backdrop-blur-sm">
            <Play className="size-5 fill-current" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">SerialAnime</span>
        </Link>

        <div className="max-w-md text-[var(--accent-fg)]">
          <h2 className="font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight">
            Anime günlüğün, listen ve topluluğun tek yerde.
          </h2>
          <p className="mt-4 text-[0.95rem] leading-relaxed opacity-85">
            Sezonu takip et, kaldığın yerden devam et ve arkadaşlarınla aynı bölümü aynı anda konuş.
          </p>

          <ul className="mt-8 flex flex-col gap-4">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 backdrop-blur-sm">
                  <item.icon className="size-4.5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-bold">{item.title}</span>
                  <span className="block text-sm opacity-80">{item.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs opacity-70 text-[var(--accent-fg)]">
          © {new Date().getFullYear()} SerialAnime · Topluluk kurallarına saygılı, reklamsız bir yer.
        </p>
      </aside>

      {/* Form paneli */}
      <div className="safe-top safe-bottom relative flex flex-col px-5 py-5 sm:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 lg:invisible" aria-label="SerialAnime ana sayfa">
            <span className="accent-gradient grid size-9 place-items-center rounded-xl">
              <Play className="size-4 fill-[var(--accent-fg)] text-[var(--accent-fg)]" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">SerialAnime</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8 sm:py-10">
          <h1 className="font-display text-[1.9rem] font-bold leading-tight tracking-tight sm:text-[2.1rem]">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-muted sm:text-[0.95rem]">{subtitle}</p> : null}

          <div className="mt-6">{children}</div>

          {footer ? <div className="mt-auto pt-8 text-center text-sm text-muted">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
