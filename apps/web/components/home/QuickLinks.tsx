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

/**
 * Ana sayfa kısayolları.
 * Kutu yerine sade bağlantılar: beş hedef tek satırda, dokunma hedefi 40 px.
 * Yatay kaydırma yalnızca dar ekranlarda devreye girer.
 */
export function QuickLinks() {
  return (
    <nav aria-label="Kısayollar" className="rail -mx-4 gap-1 px-4 sm:-mx-6 sm:px-6">
      {LINKS.filter((link) => FEATURES.xpMarket || link.href !== "/market").map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="flex h-10 shrink-0 items-center gap-2 rounded-[var(--radius-field)] px-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <link.icon className="size-4 text-accent" aria-hidden="true" />
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
