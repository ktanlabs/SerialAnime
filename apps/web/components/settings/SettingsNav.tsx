"use client";

import Link from "next/link";
import {
  BellRing,
  Download,
  Link2,
  LockKeyhole,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/core/cn";

/** İkon adları sunucudan metin olarak gelir: bileşen referansı RSC sınırından geçemez. */
export type SettingsIconName =
  | "palette"
  | "play"
  | "bell"
  | "shield"
  | "sparkles"
  | "lock"
  | "link"
  | "user"
  | "download"
  | "device";

const ICONS: Record<SettingsIconName, LucideIcon> = {
  palette: Palette,
  play: Play,
  bell: BellRing,
  shield: ShieldCheck,
  sparkles: Sparkles,
  lock: LockKeyhole,
  link: Link2,
  user: UserRound,
  download: Download,
  device: Tv,
};

export interface SettingsSectionMeta {
  id: string;
  label: string;
  hint?: string;
  icon: SettingsIconName;
  group: string;
}

interface SettingsNavProps {
  sections: readonly SettingsSectionMeta[];
  active: string;
}

/**
 * Ayar bölümleri menüsü. Bağlantı tabanlıdır (`?bolum=`): geri tuşu, yer imi ve
 * klavye gezinmesi beklendiği gibi çalışır.
 *
 * Mobilde tek satır, sağa kayan çipler; geniş ekranda gruplu tek sütun liste.
 * Her satır en az 44 px'tir. Seçili bölüm marka rengiyle ayrılır.
 */
export function SettingsNav({ sections, active }: SettingsNavProps) {
  const groups: { title: string; items: SettingsSectionMeta[] }[] = [];
  for (const section of sections) {
    const existing = groups.find((group) => group.title === section.group);
    if (existing) existing.items.push(section);
    else groups.push({ title: section.group, items: [section] });
  }

  return (
    <>
      {/* Mobil: tek satır çip şeridi, taşarsa sağa kayar. */}
      <nav aria-label="Ayar bölümleri" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 lg:hidden">
        {sections.map((item) => {
          const Icon = ICONS[item.icon];
          const selected = item.id === active;
          return (
            <Link
              key={item.id}
              href={`/ayarlar?bolum=${item.id}`}
              aria-current={selected ? "page" : undefined}
              className="chip h-9 flex-none gap-1.5"
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Masaüstü: gruplu liste. */}
      <nav aria-label="Ayar bölümleri" className="hidden flex-col gap-4 lg:flex">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-2 pb-1.5 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {group.title}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const selected = item.id === active;
                return (
                  <li key={item.id}>
                    <Link
                      href={`/ayarlar?bolum=${item.id}`}
                      aria-current={selected ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-2.5 rounded-control px-2.5 py-1.5 transition-colors",
                        selected
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-foreground hover:bg-secondary/60",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-[0.8125rem]">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
