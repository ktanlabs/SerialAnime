"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { MEGA_MENU_GROUPS } from "@/lib/routes";

interface MegaMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
}

/** Üç çizgi menüsü: tam ekran sheet. Yetkili rollere Moderasyon girişi Faz 7'de eklenir. */
export function MegaMenu({ open, onOpenChange, onOpenSearch }: MegaMenuProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Menü"
      hideTitle
      contentClassName="sheet-side safe-top safe-bottom inset-y-0 right-0 flex w-full max-w-md flex-col bg-bg text-fg shadow-xl"
    >
      <div className="flex items-center justify-between py-2 pl-5 pr-2">
        <h2 className="font-display text-xl font-bold">Menü</h2>
        <SheetClose asChild>
          <IconButton label="Menüyü kapat">
            <X className="size-6" aria-hidden="true" />
          </IconButton>
        </SheetClose>
      </div>

      <div className="px-4 pb-2">
        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            onOpenSearch();
          }}
          className="flex h-12 w-full items-center gap-3 rounded-full border border-line bg-surface px-4 text-left text-muted"
        >
          <Search className="size-5" aria-hidden="true" />
          <span>Anime, kullanıcı veya gönderi ara</span>
        </button>
      </div>

      <nav aria-label="Menü" className="flex-1 overflow-y-auto px-4 pb-6">
        {MEGA_MENU_GROUPS.map((group) => (
          <section key={group.title} className="mt-5">
            <h3 className="px-2 text-sm font-semibold text-muted">{group.title}</h3>
            <ul className="mt-1">
              {group.items.map((item) => (
                <li key={item.href}>
                  <SheetClose asChild>
                    <Link
                      href={item.href}
                      className="flex h-12 items-center rounded-xl px-2 text-base font-medium hover:bg-surface-2 active:bg-surface-2"
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </Sheet>
  );
}
