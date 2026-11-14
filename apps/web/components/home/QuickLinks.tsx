import Link from "next/link";
import { FEATURES } from "@serialanime/shared";
import { CalendarDays, ListVideo, ShoppingBag, Sparkles, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const LINKS: readonly { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/takvim", label: "Yayın takvimi", icon: CalendarDays },
  { href: "/listelerim", label: "Listelerim", icon: ListVideo },
  { href: "/gorevler", label: "Görevler", icon: Trophy },
  { href: "/market", label: "XP Market", icon: ShoppingBag },
  { href: "/wrapped", label: "Wrapped", icon: Sparkles },
];

/** Ana sayfa kısayolları: yatay kaydırmalı kapsül bağlantılar (JS yok). */
export function QuickLinks() {
  return (
    <nav aria-label="Kısayollar" className="rail -mx-4 px-4 sm:-mx-5 sm:px-5">
      {LINKS.filter((link) => FEATURES.xpMarket || link.href !== "/market").map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-fg shadow-sm transition-colors hover:border-line-strong hover:bg-surface-2"
        >
          <link.icon className="size-4 text-accent" aria-hidden="true" />
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
