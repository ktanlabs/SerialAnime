"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  ChevronRight,
  Download,
  Link2,
  LockKeyhole,
  Palette,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Tv,
  UserRound,
  X,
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
 *
 * Üstteki arama yalnızca görünen listeyi süzer; bölüm kimlikleri ve bağlantılar
 * değişmez, bu yüzden arama sırasında da doğrudan bağlantı çalışır.
 */
export function SettingsNav({ sections, active }: SettingsNavProps) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase("tr");
  const filtered = needle
    ? sections.filter((section) =>
        `${section.label} ${section.hint ?? ""} ${section.group}`.toLocaleLowerCase("tr").includes(needle),
      )
    : sections;

  const groups: { title: string; items: SettingsSectionMeta[] }[] = [];
  for (const section of filtered) {
    const existing = groups.find((group) => group.title === section.group);
    if (existing) existing.items.push(section);
    else groups.push({ title: section.group, items: [section] });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative px-1">
        <label htmlFor="ayar-bolum-ara" className="sr-only">
          Ayar bölümü ara
        </label>
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id="ayar-bolum-ara"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Bölüm ara: tema, şifre, veri…"
          autoComplete="off"
          className="h-10 w-full rounded-lg bg-muted/40 pl-9 pr-9 text-base ring-1 ring-foreground/8 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Aramayı temizle"
            className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav aria-label="Ayar bölümleri" className="flex flex-col gap-1">
        {groups.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <p className="text-sm font-semibold">Eşleşen bölüm yok</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              &ldquo;{query.trim()}&rdquo; yerine tema, güvenlik veya bildirim gibi bir sözcük dene.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Tüm bölümleri göster
            </button>
          </div>
        ) : null}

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
    </div>
  );
}
