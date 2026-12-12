"use client";

import { useState, type ReactNode } from "react";
import {
  ChevronDown,
  LayoutGrid,
  ListVideo,
  MessageSquare,
  PenLine,
  Star,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/core/cn";

export interface ProfileSectionItem {
  id: string;
  label: string;
  icon: ProfileSectionIcon;
  count?: number | null;
  content: ReactNode;
}

export type ProfileSectionIcon = "details" | "lists" | "ratings" | "reviews" | "comments";

const ICONS: Record<ProfileSectionIcon, LucideIcon> = {
  details: LayoutGrid,
  lists: ListVideo,
  ratings: Star,
  reviews: PenLine,
  comments: MessageSquare,
};

/**
 * Profil bölümleri — tek sütunlu açılır liste.
 *
 * Sekmeler artık bağlantı değil düğmedir: sayfa aşağı atlamaz, yalnızca seçilen
 * bölümün içeriği görünür. Aynı anda tek bölüm açık kalır; böylece uzun profil
 * tek ekranda taranabilir.
 */
export function ProfileSections({
  items,
  defaultOpen = null,
}: {
  items: ProfileSectionItem[];
  defaultOpen?: string | null;
}) {
  const [openId, setOpenId] = useState<string | null>(
    defaultOpen ?? items[0]?.id ?? null,
  );

  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const open = openId === item.id;
        return (
          <section
            key={item.id}
            className="overflow-hidden rounded-surface border border-border bg-card shadow-surface"
          >
            <h2>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : item.id)}
                aria-expanded={open}
                aria-controls={`profil-${item.id}`}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-secondary/60"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-control transition-colors",
                    open ? "bg-primary/12 text-primary" : "bg-secondary text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold">{item.label}</span>
                {typeof item.count === "number" && item.count > 0 ? (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-muted-foreground">
                    {item.count}
                  </span>
                ) : null}
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    open && "rotate-180 text-primary",
                  )}
                  aria-hidden="true"
                />
              </button>
            </h2>
            {open ? (
              <div id={`profil-${item.id}`} className="border-t border-border px-3.5 py-3.5 sm:px-4 sm:py-4">
                {item.content}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
