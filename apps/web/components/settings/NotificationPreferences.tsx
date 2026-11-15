"use client";

import { useState } from "react";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_META,
  type NotificationCategory,
} from "@/lib/core/notification-prefs";
import { Switch } from "@/components/ui/Switch";

/**
 * Bildirim tercihleri: kategori başına anahtar, anında kaydedilir (optimistic).
 * Kayıt başarısız olursa anahtar geri alınır ve satırda hata gösterilir.
 */
export function NotificationPreferences({
  initial,
}: {
  initial: Record<NotificationCategory, boolean>;
}) {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState<NotificationCategory | "all" | null>(null);

  const activeCount = NOTIFICATION_CATEGORIES.filter((category) => prefs[category]).length;

  async function save(category: NotificationCategory, next: boolean) {
    const previous = prefs[category];
    setPrefs((current) => ({ ...current, [category]: next }));
    setError(null);
    try {
      const response = await fetch("/api/settings/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [category]: next }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setPrefs((current) => ({ ...current, [category]: previous }));
      setError(category);
    }
  }

  async function saveAll(next: boolean) {
    const snapshot = prefs;
    setPrefs(
      Object.fromEntries(NOTIFICATION_CATEGORIES.map((category) => [category, next])) as Record<
        NotificationCategory,
        boolean
      >,
    );
    setError(null);
    try {
      const response = await fetch("/api/settings/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          Object.fromEntries(NOTIFICATION_CATEGORIES.map((category) => [category, next])),
        ),
      });
      if (!response.ok) throw new Error();
    } catch {
      setPrefs(snapshot);
      setError("all");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{activeCount} / {NOTIFICATION_CATEGORIES.length} kategori açık</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void saveAll(true)}
            className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-fg transition-colors hover:bg-surface-2"
          >
            Hepsini aç
          </button>
          <button
            type="button"
            onClick={() => void saveAll(false)}
            className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-2"
          >
            Hepsini kapat
          </button>
        </div>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {NOTIFICATION_CATEGORIES.map((category) => {
          const meta = NOTIFICATION_CATEGORY_META[category];
          return (
            <li key={category} className="flex items-center gap-4 px-3.5 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{meta.title}</span>
                <span className="block text-xs text-muted-foreground">{meta.description}</span>
                {error === category ? (
                  <span role="alert" className="mt-1 block text-xs text-danger">
                    Kaydedilemedi. Tekrar dene.
                  </span>
                ) : null}
              </span>
              <Switch
                checked={prefs[category]}
                onChange={(next) => void save(category, next)}
                label={`${meta.title} bildirimleri`}
              />
            </li>
          );
        })}
      </ul>

      {error === "all" ? (
        <p role="alert" className="text-sm text-danger">
          Değişiklikler kaydedilemedi. Tekrar dene.
        </p>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Kapattığın kategorideki bildirimler listede ve okunmamış sayısında görünmez; geçmiş silinmez, tekrar
        açtığında geri gelir.
      </p>
    </div>
  );
}
