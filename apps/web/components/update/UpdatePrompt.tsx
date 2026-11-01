"use client";

import { useCallback, useEffect, useState } from "react";
import { shouldPromptUpdate, type VersionInfo } from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const CURRENT_BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? null;
/** "Güncelle"ye basılan duyurunun kimliği (yalnızca bu oturum): güncelleme işe yaramazsa sonsuz döngüyü keser. */
const APPLIED_STORAGE_KEY = "serialanime_update_applied_for";
const CHUNK_ERROR_RE =
  /ChunkLoadError|Loading chunk [^\s]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i;

/**
 * "Güncelleme geldi" ekranı (Modül 17).
 *
 * Tetikleyiciler (giriş gerekmez, herkes için çalışır):
 *  1. Admin panelinden yayınlanan son sürümün derlemesi, bu istemcinin derlemesinden KESİN YENİ ise
 *     (`shouldPromptUpdate`; uygulama açılınca, sekme tekrar görünür olunca ve her 5 dakikada bir
 *     yoklanır). Dağıtım yapmak tek başına ekran çıkarmaz; yayınlamak gerekir.
 *  2. Eski bir sayfa artık var olmayan bir chunk'ı yüklemeye çalışıp hata alırsa.
 *
 * "Güncelle": tüm CacheStorage silinir, bekleyen service worker devreye alınır, sayfa yenilenir.
 * Döngü güvenliği iki katmanlı: karşılaştırma yönlüdür (yenilenen sayfa aynı ya da daha yeni bir
 * derlemeye düşer) ve güncelleme denenen duyuru bu oturumda bir daha gösterilmez.
 */
export function UpdatePrompt() {
  const [next, setNext] = useState<VersionInfo | null>(null);
  const [staleAssets, setStaleAssets] = useState(false);
  const [dismissedBuild, setDismissedBuild] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const checkForUpdate = useCallback(async () => {
    if (CURRENT_BUILD === "dev") return; // yerel geliştirmede kapalı
    try {
      const response = await fetch("/api/version", { cache: "no-store" });
      if (!response.ok) return;
      const info = (await response.json()) as VersionInfo;

      const prompt = shouldPromptUpdate({
        clientBuildId: CURRENT_BUILD,
        clientBuildTime: CURRENT_BUILD_TIME,
        announcedBuildId: info.announcedBuildId,
        announcedBuildTime: info.announcedBuildTime,
      });
      if (!prompt) return;

      try {
        if (window.sessionStorage.getItem(APPLIED_STORAGE_KEY) === info.announcedBuildId) return;
      } catch {
        // Depolama kapalıysa yalnızca yönlü karşılaştırmaya güveniriz.
      }
      setNext(info);
    } catch {
      // Çevrimdışı ya da geçici hata: sessizce bir sonraki kontrolü bekle.
    }
  }, []);

  useEffect(() => {
    void checkForUpdate();

    const interval = window.setInterval(() => void checkForUpdate(), CHECK_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onError = (event: ErrorEvent) => {
      if (CHUNK_ERROR_RE.test(event.message)) setStaleAssets(true);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason: unknown = event.reason;
      const message = reason instanceof Error ? reason.message : String(reason);
      if (CHUNK_ERROR_RE.test(message)) setStaleAssets(true);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    setUpdating(true);
    try {
      if (next?.announcedBuildId) window.sessionStorage.setItem(APPLIED_STORAGE_KEY, next.announcedBuildId);
    } catch {
      // Depolama kapalı olabilir; yenileme yine de yapılır.
    }
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      const registration = await navigator.serviceWorker?.getRegistration();
      registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
      await registration?.update();
    } catch {
      // Temizleme başarısız olsa bile yenileme yine de en güncel sürümü ister.
    } finally {
      window.location.reload();
    }
  }, [next]);

  const versionPending = next !== null && next.announcedBuildId !== dismissedBuild;
  const open = staleAssets || versionPending;
  // Bozuk/eksik dosyalar varken "Sonra" seçeneği sunulmaz.
  const dismissible = !staleAssets;

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value && dismissible && next) setDismissedBuild(next.announcedBuildId);
      }}
      title="Güncelleme geldi"
      dismissible={dismissible}
      contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-w-md flex-col gap-4 rounded-t-sheet bg-surface p-6 text-fg shadow-xl"
    >
      <p className="text-sm text-muted">
        {staleAssets
          ? "Bu sayfa eski bir sürümden kalmış ve bazı dosyalar bulunamıyor. Güncelleyince sayfa yenilenir ve önbellek temizlenir."
          : "Yeni sürüm hazır. Güncelleyince sayfa yenilenir ve eski önbellek temizlenir."}
      </p>

      {next ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold">Sürüm {next.label}</span>
          {next.channel !== "stable" ? (
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
              {next.channel}
            </span>
          ) : null}
        </div>
      ) : null}

      {next && next.notes.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {next.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="button"
          onClick={() => void applyUpdate()}
          disabled={updating}
          className="h-12 flex-1 rounded-full bg-accent px-6 font-semibold text-accent-fg disabled:opacity-60"
        >
          {updating ? "Güncelleniyor…" : "Güncelle"}
        </button>
        {dismissible ? (
          <button
            type="button"
            onClick={() => next && setDismissedBuild(next.announcedBuildId)}
            className="h-12 flex-1 rounded-full bg-surface-2 px-6 font-semibold"
          >
            Sonra
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
