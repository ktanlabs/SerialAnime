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
 * Ayar bölümleri menüsü. Bağlantı tabanlıdır (`?bolum=`): tarayıcı geri tuşu,
 * yer imi ve klavye gezinmesi beklendiği gibi çalışır.
 *
 * Mobilde iki sütunlu simge ızgarası, geniş ekranda tek sütunlu liste. Seçili
 * bölüm marka tonlu yüzey ve sol çizgiyle ayrılır; her satır en az 44 px'tir.
 */
export function SettingsNav({ sections, active }: SettingsNavProps) {
  const groups: { title: string; items: SettingsSectionMeta[] }[] = [];
  for (const section of sections) {
    const existing = groups.find((group) => group.title === section.group);
    if (existing) existing.items.push(section);
    else groups.push({ title: section.group, items: [section] });
  }

  return (
    <nav aria-label="Ayar bölümleri" className="flex flex-col gap-3">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-2 pb-1.5 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {group.title}
          </p>
          <ul className="grid grid-cols-2 gap-1.5 lg:grid-cols-1 lg:gap-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const selected = item.id === active;
              return (
                <li key={item.id}>
                  <Link
                    href={`/ayarlar?bolum=${item.id}`}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-2.5 rounded-control px-2.5 py-2 transition-colors",
                      selected
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-foreground hover:bg-secondary/60",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-item",
                        selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.8125rem]">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
