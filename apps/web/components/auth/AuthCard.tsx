import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bookmark, Sparkles, Trophy, Users } from "lucide-react";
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

/** Poster duvarı: kapağı olan animeler hafif eğimli kartlar hâlinde belirir. */
function PosterWall({
  artwork,
  compact = false,
}: {
  artwork: readonly (string | null)[];
  compact?: boolean;
}) {
  const covers = artwork.filter((url): url is string => Boolean(url)).slice(0, compact ? 3 : 4);
  // Kapak yoksa süs gösterme: boş posterler "yüklenmedi" gibi görünür.
  if (covers.length === 0) return null;

  return (
    <div className={cn("flex items-end", compact ? "gap-1.5" : "gap-2")} aria-hidden="true">
      {covers.map((cover, index) => (
        <span
          key={cover}
          className={cn(
            "relative aspect-[2/3] shrink-0 overflow-hidden rounded-lg border border-border bg-muted",
            compact ? "w-10" : "w-14 sm:w-16",
            index % 2 === 0 ? "-rotate-2" : "rotate-1",
          )}
          style={{ marginBottom: index % 2 === 0 ? 0 : compact ? 6 : 12 }}
        >
          <Image
            src={cover}
            alt=""
            fill
            unoptimized
            sizes={compact ? "40px" : "64px"}
            className="object-cover"
          />
        </span>
      ))}
    </div>
  );
}

/**
 * Kapak yokken marka panelinin boş kalmaması için ürünün üç sütunu.
 *
 * Poster duvarı yalnızca gerçek kapaklarla gösterilir (boş poster "yüklenmedi" gibi durur);
 * bu yüzden kapak yokken panelde sahte görsel değil, platformun ne olduğunu anlatan
 * kısa kartlar durur. İçerik yüklendiğinde posterler bu kartların yerini alır.
 */
const PILLARS = [
  {
    icon: Bookmark,
    title: "İzleme günlüğü",
    text: "Durum, bölüm ve kaldığın saniye tek yerde saklanır.",
  },
  {
    icon: Trophy,
    title: "Sezon takibi",
    text: "Yayın takvimi, puanlar ve görevler tek akışta.",
  },
  {
    icon: Users,
    title: "Topluluk",
    text: "Aynı akşamı izleyenlerle tartış, listelerini paylaş.",
  },
] as const;

function PillarStack() {
  return (
    <ul className="flex flex-col gap-2" aria-label="SerialAnime neler yapar">
      {PILLARS.map((pillar) => (
        <li
          key={pillar.title}
          className="flex items-start gap-3 rounded-xl border border-border bg-card/90 p-3 shadow-sm"
        >
          <span
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-primary"
            aria-hidden="true"
          >
            <pillar.icon className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-snug">{pillar.title}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{pillar.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Giriş/kayıt ekranlarının ortak iskeleti.
 *
 * MOBİL (yeniden tasarlandı): üstte marka ve başlığın bulunduğu yumuşak bir kapak, altında
 * yukarı taşan yuvarlatılmış form sayfası. Form tek elle kullanılacak şekilde dar, alanlar
 * 16 px yazı ve 44 px dokunma hedefiyle; alt güvenli alan (gesture bar) boş bırakılır.
 * MASAÜSTÜ: solda sakin marka paneli, sağda form — düzen korunur.
 */
export function AuthCard({ title, subtitle, children, footer, artwork = [] }: AuthCardProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:grid lg:grid-cols-[1fr_minmax(0,30rem)]">
      {/* ---------------- MOBİL KAPAK ---------------- */}
      <header className="relative overflow-hidden border-b border-border bg-card px-5 pb-12 pt-[max(1.1rem,env(safe-area-inset-top))] lg:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-24 size-56 rounded-full bg-accent-soft blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-6 size-40 rounded-full bg-primary/10 blur-2xl"
        />

        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-lg">
            <BrandLockup compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="relative mt-6">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3" aria-hidden="true" />
            SerialAnime
          </p>
          <h1 className="mt-2.5 text-[1.85rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 text-[0.92rem] leading-relaxed text-muted-foreground text-pretty">
              {subtitle}
            </p>
          ) : null}
        </div>

        {artwork.some(Boolean) ? (
          <div className="relative mt-5">
            <PosterWall artwork={artwork} compact />
          </div>
        ) : null}
      </header>

      {/* ---------------- MASAÜSTÜ MARKA PANELİ ---------------- */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-muted p-10 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_right,var(--line)_1px,transparent_1px),linear-gradient(to_bottom,var(--line)_1px,transparent_1px)] [background-size:48px_48px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-accent-soft blur-3xl"
        />

        <Link
          href="/"
          className="relative inline-flex w-fit items-center gap-3"
          aria-label="SerialAnime ana sayfa"
        >
          <BrandMark className="size-9" />
          <span className="text-lg font-semibold tracking-[-0.02em]">
            Serial<span className="text-primary">Anime</span>
          </span>
        </Link>

        <div className="relative my-auto flex max-w-lg flex-col gap-10 py-10">
          <div>
            <h2 className="text-[2.1rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance xl:text-[2.6rem]">
              Anime günlüğün, listen ve topluluğun tek yerde.
            </h2>
            {/* Aynı üç şeyi iki kez söylememek için maddeler kaldırıldı: aşağıdaki kartlar
                zaten platformun üç sütununu tek tek anlatıyor. */}
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
              Kaldığın saniyeden devam et — bölüm, cihaz fark etmez.
            </p>
          </div>
          {artwork.some(Boolean) ? <PosterWall artwork={artwork} /> : <PillarStack />}
        </div>

        <p className="relative text-xs leading-relaxed text-muted-foreground">
          © {new Date().getFullYear()} SerialAnime · Reklamsız, topluluk kurallarına saygılı.
        </p>
      </aside>

      {/* ---------------- FORM ---------------- */}
      <div
        className={cn(
          "relative -mt-7 flex flex-col rounded-t-3xl border-t border-border bg-bg px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-6",
          "sm:px-8 lg:mt-0 lg:rounded-none lg:border-0 lg:pt-5 lg:pb-5",
        )}
      >
        <div className="hidden items-center justify-end lg:flex">
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center pb-6 pt-2 sm:pt-4 lg:pb-10 lg:pt-10">
          <h2 className="hidden text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.035em] text-balance lg:block lg:text-[2rem]">
            {title}
          </h2>
          {subtitle ? (
            <p className="hidden mt-2 text-sm leading-relaxed text-muted-foreground text-pretty lg:block">
              {subtitle}
            </p>
          ) : null}

          <div className="lg:mt-7">{children}</div>

          {footer ? (
            <div className="pt-6 text-center text-sm text-muted-foreground">{footer}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
