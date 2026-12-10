import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BrandLockup } from "@/components/brand/BrandMark";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Poster şeridi için anime kapakları (AniList CDN). Boşsa şerit çizilmez. */
  artwork?: readonly (string | null)[];
}

const PILLARS = [
  "Kaldığın saniyeden devam et — bölüm ve cihaz fark etmez.",
  "Sezon takvimi, puanlar ve görevler tek akışta.",
  "Aynı akşamı izleyenlerle tartış, listelerini paylaş.",
] as const;

/**
 * Giriş/kayıt iskeleti — Unbound'un iki kolonlu düzeni.
 *
 * Solda sayfa zemini üzerinde marka, büyük başlık ve üç kısa ilke; sağda ince
 * çizgiyle ayrılmış form kolonu. Kapak duvarı, siyah perde ve degrade yok.
 * Form alanları gömük alan dilini kullanır; dokunma hedefleri 44 px'in altına inmez.
 */
export function AuthCard({ title, subtitle, children, footer, artwork = [] }: AuthCardProps) {
  const covers = artwork.filter((url): url is string => Boolean(url)).slice(0, 6);

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_32rem]">
      <aside className="dotted-bg relative flex flex-col gap-10 px-(--page-gutter) py-6 lg:px-12 lg:py-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-control">
            <BrandLockup compact />
          </Link>
          <span className="lg:hidden">
            <ThemeToggle />
          </span>
        </div>

        <div className="hidden flex-1 flex-col justify-center gap-6 py-8 lg:flex">
          <p className="kicker">İzleme günlüğü ve topluluk</p>
          <h1 className="max-w-[20ch] font-secondary text-[2.5rem] font-bold leading-[1.02] tracking-[-0.04em] text-fade sm:text-5xl lg:text-6xl">
            Anime günlüğün, listen ve topluluğun tek yerde.
          </h1>
          <ul className="flex max-w-md flex-col gap-3">
            {PILLARS.map((pillar) => (
              <li key={pillar} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                {pillar}
              </li>
            ))}
          </ul>

          {covers.length > 0 ? (
            <div aria-hidden="true" className="mt-2 hidden max-w-md grid-cols-6 gap-2 lg:grid">
              {covers.map((cover) => (
                <span
                  key={cover}
                  className="relative aspect-[2/3] overflow-hidden rounded-item border bg-muted"
                >
                  <Image src={cover} alt="" fill unoptimized sizes="80px" className="object-cover" />
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <p className="hidden text-xs leading-relaxed text-muted-foreground lg:block">
          © {new Date().getFullYear()} SerialAnime · Reklamsız, topluluk kurallarına saygılı.
        </p>
      </aside>

      <section className="flex flex-col border-t bg-background px-(--page-gutter) py-8 sm:px-10 lg:border-l lg:border-t-0 lg:px-12">
        <div className="hidden items-center justify-end lg:flex">
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-6 lg:py-10">
          <h2 className="font-secondary text-3xl font-bold tracking-[-0.035em] text-balance">{title}</h2>
          {subtitle ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">{subtitle}</p>
          ) : null}

          <div className="mt-7">{children}</div>

          {footer ? <div className="pt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </section>
    </div>
  );
}
