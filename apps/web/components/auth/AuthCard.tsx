import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BrandLockup, BrandMark } from "@/components/brand/BrandMark";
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
  "Kaldığın saniyeden devam et — bölüm, cihaz fark etmez.",
  "İzlediklerini listelere ayır, sezonu takip et.",
  "Toplulukta tartış, aynı akşamı paylaş.",
];

/** Poster duvarı: kapağı olan animeler hafif eğimli kartlar hâlinde belirir. */
function PosterWall({ artwork }: { artwork: readonly (string | null)[] }) {
  const covers = artwork.filter((url): url is string => Boolean(url)).slice(0, 4);
  // Kapak yoksa süs gösterme: boş posterler "yüklenmedi" gibi görünür.
  if (covers.length === 0) return null;

  return (
    <div className="flex items-end gap-2" aria-hidden="true">
      {covers.map((cover, index) => (
        <span
          key={cover}
          className={cn(
            "relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-[var(--radius-field)] border border-line bg-surface-2 sm:w-16",
            index % 2 === 0 ? "-rotate-2" : "rotate-1",
          )}
          style={{ marginBottom: index % 2 === 0 ? 0 : 12 }}
        >
          <Image src={cover} alt="" fill unoptimized sizes="64px" className="object-cover" />
        </span>
      ))}
    </div>
  );
}

/**
 * Giriş/kayıt ekranlarının ortak iskeleti: geniş ekranda sakin marka paneli + form,
 * mobilde tek kolon akış. Çubuklar (üst/alt) bu sayfalarda gizlenir.
 */
export function AuthCard({ title, subtitle, children, footer, artwork = [] }: AuthCardProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,30rem)]">
      {/* Marka paneli — yalnızca geniş ekran. */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface-2 p-10 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_right,var(--line)_1px,transparent_1px),linear-gradient(to_bottom,var(--line)_1px,transparent_1px)] [background-size:48px_48px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-accent-soft blur-3xl"
        />

        <Link href="/" className="relative inline-flex w-fit items-center gap-3" aria-label="SerialAnime ana sayfa">
          <BrandMark className="size-9" />
          <span className="font-display text-lg font-semibold tracking-[-0.02em]">
            Serial<span className="text-accent">Anime</span>
          </span>
        </Link>

        <div className="relative my-auto flex max-w-lg flex-col gap-10 py-10">
          <div>
            <h2 className="text-[2.1rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance xl:text-[2.6rem]">
              Anime günlüğün, listen ve topluluğun tek yerde.
            </h2>
            <ul className="mt-6 flex flex-col gap-2.5">
              {HIGHLIGHTS.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                  <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <PosterWall artwork={artwork} />
        </div>

        <p className="relative text-xs leading-relaxed text-muted-foreground">
          © {new Date().getFullYear()} SerialAnime · Reklamsız, topluluk kurallarına saygılı.
        </p>
      </aside>

      {/* Form paneli */}
      <div className="safe-top safe-bottom relative flex flex-col px-5 py-5 sm:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex lg:invisible" aria-label="SerialAnime ana sayfa">
            <BrandLockup compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center pb-10 pt-8 sm:pt-10">
          <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.035em] text-balance sm:text-[2rem]">
            {title}
          </h1>
          {subtitle ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">{subtitle}</p> : null}

          <div className="mt-7">{children}</div>

          {footer ? <div className="pt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
