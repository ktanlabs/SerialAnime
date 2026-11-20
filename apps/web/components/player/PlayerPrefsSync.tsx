"use client";

import { useEffect } from "react";
import { applyAccountPrefs } from "@/lib/player/prefs";

/**
 * Hesaba yazılan oynatıcı tercihlerini bir kez okur ve yerel depoya uygular.
 *
 * Oynatıcı ile ayarlar sayfası aynı depoyu (`lib/player/prefs.ts`) paylaştığı için bu bileşen
 * her iki yüzeye de takılır: intro atlama ve sonraki bölüm tercihi cihazlar arasında taşınır,
 * hız/sarma/görüntü profili cihazda kalır. Oturum yoksa istek 401 döner ve hiçbir şey değişmez.
 */
export function PlayerPrefsSync() {
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/settings/player", { cache: "no-store" });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (cancelled || typeof data !== "object" || data === null) return;
        const { autoSkipIntro, autoplayNextEpisode } = data as {
          autoSkipIntro?: unknown;
          autoplayNextEpisode?: unknown;
        };
        if (typeof autoSkipIntro !== "boolean" || typeof autoplayNextEpisode !== "boolean") return;
        applyAccountPrefs({ autoSkipIntro, autoplayNextEpisode });
      } catch {
        /* çevrimdışı: cihazdaki tercihler geçerli kalır */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
