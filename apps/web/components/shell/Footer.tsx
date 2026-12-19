"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BrandLockup } from "@/components/brand/BrandMark";
import { isNativeApp } from "@/lib/platform/capacitor";

type FooterLink = { label: string; href: string };

const PRODUCT_LINKS: FooterLink[] = [
  { href: "/anime", label: "Anime Kataloğu" },
  { href: "/takvim", label: "Yayın Takvimi" },
  { href: "/odalar", label: "İzleme Odaları" },
  { href: "/listelerim", label: "Listelerim" },
  { href: "/topluluk", label: "Topluluk" },
];

const SUPPORT_LINKS: FooterLink[] = [
  { href: "/uygulama-indir", label: "Uygulamayı İndir" },
  { href: "/hata-bildir", label: "Hata Bildir" },
  { href: "/surum-notlari", label: "Sürüm Notları" },
  { href: "/blog", label: "Blog" },
  { href: "/krediler", label: "Krediler" },
];

const LEGAL_LINKS: FooterLink[] = [
  { href: "/gizlilik", label: "Gizlilik Politikası" },
  { href: "/sartlar", label: "Kullanım Şartları" },
  { href: "/topluluk-kurallari", label: "Topluluk Kuralları" },
  { href: "/dmca", label: "Telif Hakkı ve DMCA" },
];

const CURRENT_YEAR = new Date().getFullYear();

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-foreground/80">
        {title}
      </h3>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  const native = useSyncExternalStore(
    () => () => undefined,
    () => isNativeApp(),
    () => false,
  );
  const supportLinks = native
    ? SUPPORT_LINKS.filter((link) => link.href !== "/uygulama-indir")
    : SUPPORT_LINKS;

  return (
    <footer className="mt-auto border-t border-border/70 bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center" aria-label="SerialAnime ana sayfa">
              <BrandLockup compact />
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Modern anime izleme günlüğün, yayın takvimin ve topluluğun.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:gap-14">
            <FooterColumn title="Keşfet" links={PRODUCT_LINKS} />
            <FooterColumn title="Destek" links={supportLinks} />
            <FooterColumn title="Yasal" links={LEGAL_LINKS} />
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} SerialAnime. Tüm hakları saklıdır.</p>
          <p>
            SerialAnime bir <span className="font-medium text-foreground/85">Ktan Labs</span> kuruluşudur.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
