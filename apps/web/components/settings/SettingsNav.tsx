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
 *
 * Seçili satır çerçeve ya da ikon kutusu yerine marka tonlu yüzeyle ayrılır; grup
 * başlıkları küçük harf aralıklı etiketlerdir. Mobilde aynı liste tam genişlikte
 * satırlar hâlinde açılır ve sağdaki ok bölüme girişi işaret eder.
 */
export function SettingsNav({ sections, active }: SettingsNavProps) {
  const groups: { title: string; items: SettingsSectionMeta[] }[] = [];
  for (const section of sections) {
    const existing = groups.find((group) => group.title === section.group);
    if (existing) existing.items.push(section);
    else groups.push({ title: section.group, items: [section] });
  }

  return (
    <nav aria-label="Ayar bölümleri" className="flex flex-col gap-1">
      {groups.map((group) => (
        <div key={group.title} className="py-1">
          <p className="px-3 pb-1.5 pt-2 text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {group.title}
          </p>
          <ul className="flex flex-col">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const selected = item.id === active;
              return (
                <li key={item.id}>
                  <Link
                    href={`/ayarlar?bolum=${item.id}`}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "group flex min-h-12 items-center gap-3 rounded-md px-3 py-2.5 transition-colors",
                      selected ? "bg-primary/10" : "hover:bg-muted/60",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        selected
                          ? "text-primary"
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm font-semibold",
                          selected ? "text-primary" : "text-foreground",
                        )}
                      >
                        {item.label}
                      </span>
                      {item.hint ? (
                        <span
                          className={cn(
                            "mt-0.5 block truncate text-xs",
                            selected ? "text-primary/70" : "text-muted-foreground",
                          )}
                        >
                          {item.hint}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight
                      className={cn(
                        "size-4 shrink-0 lg:hidden",
                        selected ? "text-primary" : "text-muted-foreground",
                      )}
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
