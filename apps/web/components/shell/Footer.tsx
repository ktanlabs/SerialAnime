"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { isNativeApp } from "@/lib/platform/capacitor";

/*
 * Altlık — Unbound'ın düzeni: solda marka ve tek cümle, sağda üç sütun bağlantı,
 * altta ince çizgi ve telif. Bağlantılar var olan sayfalara gider.
 */

type FooterLink = { label: string; href: string };

const PRODUCT_LINKS: FooterLink[] = [
  { href: "/anime", label: "Anime Kataloğu" },
  { href: "/takvim", label: "Yayın Takvimi" },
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
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      <ul className="space-y-3">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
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
    <footer className="mt-auto border-t bg-background">
      <div className="page-frame pt-16 pb-10 md:pb-12">
        <div className="flex flex-col gap-8 lg:flex-row">
          <div className="lg:flex-1">
            <Link href="/" className="inline-block" aria-label="SerialAnime ana sayfa">
              <BrandMark className="size-14" />
            </Link>
            <p className="mt-4 mb-4 max-w-xs text-sm text-muted-foreground">
              Anime izleme günlüğün ve topluluğun: bölümlerini işaretle, serilerini takip et,
              arkadaşlarınla konuş.
            </p>
            <p className="text-sm text-muted-foreground">
              © {CURRENT_YEAR} SerialAnime. Tüm hakları saklıdır.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              SerialAnime bir <span className="font-semibold text-foreground">Ktan Labs</span> kuruluşudur.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:flex-1">
            <FooterColumn title="Keşfet" links={PRODUCT_LINKS} />
            <FooterColumn title="Destek" links={supportLinks} />
            <FooterColumn title="Yasal" links={LEGAL_LINKS} />
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
