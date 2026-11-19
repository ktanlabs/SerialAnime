import Link from "next/link";
import {
  BellRing,
  ChevronRight,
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
  /** Kenar çubuğundaki başlık grubu (ör. "Hesap"). */
  group: string;
}

interface SettingsNavProps {
  sections: readonly SettingsSectionMeta[];
  active: string;
}

/**
 * Ayar bölümleri menüsü. Bağlantı tabanlıdır (`?bolum=`), yani tarayıcı geri tuşu,
 * yer imi ve klavye gezinmesi beklendiği gibi çalışır; JS olmadan da kullanılabilir.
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
          <div key={group.title} className="rounded-xl">
            <p className="flex min-h-9 items-center rounded-lg px-3 py-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {group.title}
            </p>
            <ul className="mt-1 flex flex-col gap-1">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const selected = item.id === active;
                return (
                  <li key={item.id}>
                    <Link
                      href={`/ayarlar?bolum=${item.id}`}
                      aria-current={selected ? "page" : undefined}
                      className={cn(
                        "group flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors",
                        selected ? "bg-accent-soft" : "hover:bg-muted",
                      )}
                    >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-lg border transition-colors",
                        selected
                          ? "border-primary/30 bg-card text-primary"
                          : "border-border bg-card text-muted-foreground group-hover:text-foreground",
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm font-semibold", selected ? "text-primary" : "text-foreground")}>
                        {item.label}
                      </span>
                      {item.hint ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.hint}</span> : null}
                    </span>
                    <ChevronRight
                      className={cn("size-4 shrink-0 text-muted-foreground lg:hidden", selected && "text-primary")}
                      aria-hidden="true"
                    />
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
