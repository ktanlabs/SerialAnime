import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface PairShellProps {
  children: ReactNode;
  /** Alt satır: verilmezse indirme sayfasına giden varsayılan yardımcı metin gösterilir. */
  footnote?: ReactNode;
}

/**
 * TV eşleştirme yüzeylerinin ortak kabuğu.
 *
 * Bu ekranlar uygulama kabuğunun (üst çubuk, alt gezinme) dışında tam ekran açılır: kullanıcı
 * TV'nin karşısında telefonla tek bir işi yapar. Bu yüzden üstte yalnızca marka ve tema düğmesi
 * durur, içerik tek sütunda ortalanır; çentik ve gesture bar için güvenli alan korunur.
 */
export function PairShell({ children, footnote }: PairShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-bg px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(120% 90% at 12% 0%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.22) 0%, transparent 58%), linear-gradient(180deg, var(--bg-deep) 0%, var(--background) 72%)",
        }}
      />

      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          aria-label="SerialAnime ana sayfa"
          className="rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <BrandLockup compact />
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-6">{children}</main>

      <p className="mx-auto w-full max-w-md text-center text-xs leading-relaxed text-muted-foreground">
        {footnote ?? (
          <>
            TV uygulaması olmadan da{" "}
            <Link href="/uygulama-indir" className="font-semibold text-primary hover:underline">
              indirme sayfasından
            </Link>{" "}
            kurulum adımlarını görebilirsin.
          </>
        )}
      </p>
    </div>
  );
}
