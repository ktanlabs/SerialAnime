import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Play } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BrandLockup, BrandMark } from "@/components/brand/BrandMark";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Poster duvarı için anime kapakları (AniList CDN). Boşsa yalnızca gradyan gösterilir. */
  artwork?: readonly (string | null)[];
}

/**
 * Kapak duvarı: gerçek afişlerden kenardan taşan bir şerit.
 *
 * Yayın platformu giriş ekranının imzası: arkada içerik, önde karartma, üstünde
 * form. Afiş yoksa duvar çizilmez — boş poster "yüklenmedi" gibi görünür.
 */
function CoverWall({ covers }: { covers: string[] }) {
  if (covers.length === 0) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 grid grid-cols-3 gap-[2px] opacity-70 sm:grid-cols-4">
      {covers.slice(0, 8).map((cover, index) => (
        <span key={`${cover}-${index}`} className="relative overflow-hidden bg-muted">
          <Image src={cover} alt="" fill unoptimized sizes="25vw" className="object-cover" />
        </span>
      ))}
    </div>
  );
}

const PILLARS = [
  "Kaldığın saniyeden devam et — bölüm ve cihaz fark etmez.",
  "Sezon takvimi, puanlar ve görevler tek akışta.",
  "Aynı akşamı izleyenlerle tartış, listelerini paylaş.",
] as const;

/**
 * Giriş/kayıt iskeleti — sinematik sürüm.
 *
 * MOBİL: üstte yarıya yakın bir afiş kapağı (gerçek posterler + siyah perde),
 * üstünde marka ve başlık; altında yukarı taşan form paneli. Tek elle kullanım
 * için form dar, alanlar 16 px yazı ve 44 px dokunma hedefiyle.
 *
 * MASAÜSTÜ: solda tam yükseklikte afiş duvarı ve künye, sağda 32 rem'lik form
 * sütunu. Yayın platformu dilinde olduğu gibi koyu zemin her iki temada da
 * okunur kalır (perde siyahtan kurulur).
 */
export function AuthCard({ title, subtitle, children, footer, artwork = [] }: AuthCardProps) {
  const covers = artwork.filter((url): url is string => Boolean(url));

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* ---------------- MOBİL ---------------- */}
      <header className="relative isolate flex min-h-[17.5rem] flex-col overflow-hidden px-5 pb-14 pt-[max(1.1rem,env(safe-area-inset-top))] lg:hidden">
        <CoverWall covers={covers} />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "linear-gradient(to top, var(--background) 2%, oklch(0 0 0 / 0.72) 46%, oklch(0 0 0 / 0.55) 100%)",
          }}
        />

        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-lg">
            <BrandLockup compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="relative mt-auto pt-10">
          <p className="flex items-center gap-2 text-[0.64rem] font-semibold uppercase tracking-[0.3em] text-white/65">
            <span className="h-3 w-[3px] shrink-0 rounded-full bg-sakura" aria-hidden="true" />
            SerialAnime
          </p>
          <h1 className="display-title mt-2.5 text-[2.3rem] text-white">{title}</h1>
          {subtitle ? (
            <p className="mt-1.5 text-[0.92rem] leading-relaxed text-white/70 text-pretty">{subtitle}</p>
          ) : null}
        </div>
      </header>

      <div className="relative -mt-8 flex flex-1 flex-col rounded-t-[1.75rem] bg-background px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-6 lg:hidden">
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
          {children}
          {footer ? <div className="pt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </div>

      {/* ---------------- MASAÜSTÜ ---------------- */}
      <div className="hidden min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_32rem]">
        <aside className="relative isolate flex flex-col justify-between overflow-hidden p-10 xl:p-14">
          <CoverWall covers={covers} />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              backgroundImage:
                "linear-gradient(to right, oklch(0 0 0 / 0.86) 0%, oklch(0 0 0 / 0.6) 62%, oklch(0 0 0 / 0.84) 100%)",
            }}
          />

          <Link href="/" className="relative inline-flex w-fit items-center gap-3 text-white" aria-label="SerialAnime ana sayfa">
            <BrandMark className="size-9" />
            <span className="text-lg font-semibold tracking-[-0.02em]">
              Serial<span className="text-primary">Anime</span>
            </span>
          </Link>

          <div className="relative flex max-w-xl flex-col gap-6 pb-6">
            <p className="flex items-center gap-2 text-[0.64rem] font-semibold uppercase tracking-[0.3em] text-white/60">
              <span className="h-3 w-[3px] shrink-0 rounded-full bg-sakura" aria-hidden="true" />
              İzleme günlüğü ve topluluk
            </p>
            <h2 className="display-title text-[2.9rem] text-white xl:text-[3.4rem]">
              Anime günlüğün, listen ve topluluğun tek yerde.
            </h2>
            <ul className="flex flex-col gap-2.5">
              {PILLARS.map((pillar) => (
                <li key={pillar} className="flex items-start gap-2.5 text-sm leading-relaxed text-white/75">
                  <Play className="mt-0.5 size-3.5 shrink-0 fill-current text-sakura" aria-hidden="true" />
                  {pillar}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-xs leading-relaxed text-white/50">
            © {new Date().getFullYear()} SerialAnime · Reklamsız, topluluk kurallarına saygılı.
          </p>
        </aside>

        <section className="relative flex flex-col bg-background p-8 xl:p-10">
          <div className="flex items-center justify-end">
            <ThemeToggle />
          </div>
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
            <h2 className="display-title text-[2rem]">{title}</h2>
            {subtitle ? (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">{subtitle}</p>
            ) : null}

            <div className="mt-7">{children}</div>

            {footer ? <div className="pt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
