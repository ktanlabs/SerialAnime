import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ListVideo, Play, Users } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/core/cn";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Marka panelindeki poster duvarı için anime kapakları (AniList CDN). Boşsa gradyan gösterilir. */
  artwork?: readonly (string | null)[];
}

const HIGHLIGHTS = [
  { icon: Play, title: "Reklamsız oynatıcı", text: "Kaldığın saniyeden devam et, bölümü kaçırma." },
  { icon: ListVideo, title: "Kişisel listeler", text: "İzlediklerini, planlarını ve favorilerini topla." },
  { icon: Users, title: "Gerçek topluluk", text: "Takip et, tartış, aynı anda bölüm izle." },
];

const STATS = [
  { value: "10.000+", label: "anime" },
  { value: "Günlük", label: "görevler" },
  { value: "0", label: "reklam" },
];

/** Poster duvarı: kapağı olan animeler hafif eğimli kartlar hâlinde sağ kenarda belirir. */
function PosterWall({ artwork }: { artwork: readonly (string | null)[] }) {
  const covers = artwork.filter((url): url is string => Boolean(url)).slice(0, 4);
  if (covers.length === 0) {
    return (
      <div className="relative h-40 w-24 shrink-0" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="absolute inset-y-0 w-16 rounded-lg border border-white/25 bg-white/10 backdrop-blur-sm"
            style={{ right: index * 18, transform: `rotate(${(index - 1) * 6}deg)` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2" aria-hidden="true">
      {covers.map((cover, index) => (
        <span
          key={cover}
          className={cn(
            "relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg border border-white/25 shadow-lg sm:w-20",
            index % 2 === 0 ? "-rotate-3" : "rotate-2",
          )}
          style={{ marginBottom: index % 2 === 0 ? 0 : 14 }}
        >
          <Image src={cover} alt="" fill unoptimized sizes="80px" className="object-cover" />
        </span>
      ))}
    </div>
  );
}

/**
 * Giriş/kayıt ekranlarının ortak iskeleti: geniş ekranda marka paneli + form,
 * mobilde tek kolon akış. Çubuklar (üst/alt) bu sayfalarda gizlenir.
 */
export function AuthCard({ title, subtitle, children, footer, artwork = [] }: AuthCardProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Marka paneli — yalnızca geniş ekran */}
      <aside className="relative hidden overflow-hidden border-r border-line lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="accent-gradient absolute inset-0 -z-10" aria-hidden="true" />
        <div
          className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_10%_0%,oklch(1_0_0/0.22),transparent_60%)]"
          aria-hidden="true"
        />
        {/* Derinlik: bulanık renk lekeleri ve ince ızgara dokusu (hareketsiz, GPU dostu). */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="absolute -left-20 top-10 size-72 rounded-full bg-white/15 blur-3xl" />
          <div className="absolute -bottom-24 right-0 size-80 rounded-full bg-black/20 blur-3xl" />
          <div className="absolute inset-0 opacity-[0.14] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px]" />
        </div>

        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2.5 text-[var(--accent-fg)]"
          aria-label="SerialAnime ana sayfa"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-white/20 backdrop-blur-sm">
            <Play className="size-5 fill-current" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">SerialAnime</span>
        </Link>

        <div className="max-w-lg text-[var(--accent-fg)]">
          <h2 className="font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight">
            Anime günlüğün, listen ve topluluğun tek yerde.
          </h2>
          <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed opacity-85">
            Sezonu takip et, kaldığın yerden devam et ve arkadaşlarınla aynı bölümü aynı anda konuş.
          </p>

          <div className="mt-8 flex items-end gap-6">
            <ul className="flex flex-col gap-4">
              {HIGHLIGHTS.map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 backdrop-blur-sm">
                    <item.icon className="size-[1.1rem]" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{item.title}</span>
                    <span className="block text-sm opacity-80">{item.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="hidden xl:block">
              <PosterWall artwork={artwork} />
            </div>
          </div>

          <dl className="mt-9 flex max-w-md divide-x divide-white/20 rounded-2xl border border-white/20 bg-white/10 py-3 backdrop-blur-sm">
            {STATS.map((stat) => (
              <div key={stat.label} className="flex-1 px-3 text-center">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-display text-lg font-bold leading-none tabular-nums">{stat.value}</dd>
                <p className="mt-1 text-[0.7rem] uppercase tracking-wide opacity-75">{stat.label}</p>
              </div>
            ))}
          </dl>
        </div>

        <p className="text-xs text-[var(--accent-fg)] opacity-70">
          © {new Date().getFullYear()} SerialAnime · Topluluk kurallarına saygılı, reklamsız bir yer.
        </p>
      </aside>

      {/* Form paneli */}
      <div className="safe-top safe-bottom relative flex flex-col overflow-hidden px-5 py-5 sm:px-8">
        {/* Mobilde form panelinin üstünde yumuşak marka ışığı */}
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-56 bg-[radial-gradient(70%_100%_at_50%_0%,var(--accent-soft),transparent_70%)] lg:hidden"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 lg:invisible" aria-label="SerialAnime ana sayfa">
            <span className="accent-gradient grid size-9 place-items-center rounded-xl">
              <Play className="size-4 fill-[var(--accent-fg)] text-[var(--accent-fg)]" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">SerialAnime</span>
          </Link>
          <ThemeToggle />
        </div>

        {/* Mobil marka bloğu: masaüstü paneli yerine kompakt, gradyanlı karşılama. */}
        <div className="relative mx-auto mt-4 w-full max-w-sm overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:hidden">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_120%_at_0%_0%,var(--accent-soft),transparent_65%)]" aria-hidden="true" />
          <p className="font-display text-[1.05rem] font-bold leading-snug tracking-tight">
            Anime günlüğün, listen ve topluluğun tek yerde.
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {HIGHLIGHTS.map((item) => (
              <li
                key={item.title}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/60 px-2.5 py-1 text-[0.7rem] font-semibold text-muted"
              >
                <item.icon className="size-3 text-accent" aria-hidden="true" />
                {item.title}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-6 sm:py-10">
          <h1 className="font-display text-[1.7rem] font-bold leading-tight tracking-tight sm:text-[2.1rem]">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-muted sm:text-[0.95rem]">{subtitle}</p> : null}

          <div className="mt-6">{children}</div>

          {footer ? <div className="mt-auto pt-8 text-center text-sm text-muted">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
