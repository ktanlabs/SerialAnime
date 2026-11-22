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

/**
 * Poster duvarı: kapaklı animeler tek sıra hâlinde, hizada durur.
 * Eğim/dağınık yükseklik denemesi kaldırıldı — kapağı olan gerçek kapaklar
 * süs gibi değil, bir program şeridi gibi okunur.
 */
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
    <div className={cn("flex items-start", compact ? "gap-1.5" : "gap-2")} aria-hidden="true">
      {covers.map((cover) => (
        <span
          key={cover}
          className={cn(
            "relative aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-muted shadow-lg",
            compact ? "w-10" : "w-20 xl:w-24",
          )}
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
 * üç satır durur. Kart ve renkli ikon kutusu yok: ince ayraçlar yeter.
 */
const PILLARS = [
  {
    title: "İzleme günlüğü",
    text: "Durum, bölüm ve kaldığın saniye tek yerde saklanır.",
  },
  {
    title: "Sezon takibi",
    text: "Yayın takvimi, puanlar ve görevler tek akışta.",
  },
  {
    title: "Topluluk",
    text: "Aynı akşamı izleyenlerle tartış, listelerini paylaş.",
  },
] as const;

function PillarStack() {
  return (
    <ul
      className="flex flex-col divide-y divide-border/60 border-y border-border/60"
      aria-label="SerialAnime neler yapar"
    >
      {PILLARS.map((pillar) => (
        <li key={pillar.title} className="flex items-start gap-3 py-3">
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
      <header className="relative isolate overflow-hidden border-b border-border/60 bg-background px-5 pb-14 pt-[max(1.1rem,env(safe-area-inset-top))] lg:hidden">
        {/* Mobil kapak: marka gradyanı, arkada poster şeridi. Form bu kapağın üstüne biner. */}
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(120% 100% at 14% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.28) 0%, transparent 60%), linear-gradient(180deg, var(--bg-deep) 0%, var(--background) 84%)",
          }}
        />
        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="SerialAnime ana sayfa" className="rounded-lg">
            <BrandLockup compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="relative mt-6">
          <p className="flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.26em] text-muted-foreground">
            <span className="h-3 w-0.5 shrink-0 bg-sakura" aria-hidden="true" />
            SerialAnime
          </p>
          <h1 className="mt-2.5 text-[2.05rem] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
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
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden border-r border-border/60 bg-background p-10 lg:flex xl:p-12">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(120% 110% at 20% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.26) 0%, transparent 58%), radial-gradient(80% 70% at 100% 100%, oklch(0.56 0.19 5 / 0.16) 0%, transparent 60%), linear-gradient(180deg, var(--bg-deep) 0%, var(--background) 78%)",
          }}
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

        {/* Künye bloğu alta yaslanır: üstte tek bir sakin boşluk, altta editoryal künye.
            Blur lekeleri ve ızgara deseni kaldırıldı; renk yalnızca ince çizgide. */}
        <div className="relative mt-auto flex max-w-lg flex-col gap-7 pb-8 pt-16">
          <div>
            <p className="flex items-center gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.26em] text-muted-foreground">
              <span className="h-3 w-0.5 shrink-0 bg-sakura" aria-hidden="true" />
              SerialAnime
            </p>
            <h2 className="mt-4 text-[2.1rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance xl:text-[2.6rem]">
              Anime günlüğün, listen ve topluluğun tek yerde.
            </h2>
            {/* Aynı üç şeyi iki kez söylememek için maddeler kaldırıldı: aşağıdaki satırlar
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
          "relative -mt-8 flex flex-col rounded-t-[1.75rem] border-t border-border/60 bg-background px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-6",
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
