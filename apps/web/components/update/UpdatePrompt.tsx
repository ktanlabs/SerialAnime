"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { shouldPromptUpdate, type VersionInfo } from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const CURRENT_BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? null;
/** Aynı sürüm için güncelleme denendiyse sonsuz döngüyü keser. */
const APPLIED_STORAGE_KEY = "serialanime_update_applied_for";
const CHECK_EVENT = "serialanime:check-update";
const CHUNK_ERROR_RE =
  /ChunkLoadError|Loading chunk [^\s]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i;

/**
 * Zorunlu güncelleme ekranı.
 *
 * Yeni bir sürüm yayınlandığında ya da eski bir sekme silinmiş bir chunk'a takıldığında tam ekran,
 * kapatılamayan "Güncelleme geldi" ekranı çıkar. "Güncelle" önbellekleri, service worker'ı ve eski
 * oturumluk dosyaları temizler; sayfa yeni derlemeyi ister. Sürüm notları ayrı bir popup olarak
 * değil, bu ekranın içinde gösterilir.
 */
export function UpdatePrompt() {
  const [next, setNext] = useState<VersionInfo | null>(null);
  const [staleAssets, setStaleAssets] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [step, setStep] = useState(0);

  const checkForUpdate = useCallback(async () => {
    if (CURRENT_BUILD === "dev") return;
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
        // Depolama kapalıysa yönlü karşılaştırmaya güvenilir.
      }
      setNext(info);
    } catch {
      // Çevrimdışı ya da geçici hata: sonraki yoklamayı bekle.
    }
  }, []);

  useEffect(() => {
    // İlk kontrolü bir sonraki göreve bırak: effect gövdesinde doğrudan durum güncellemeyiz.
    const initial = window.setTimeout(() => void checkForUpdate(), 0);
    const interval = window.setInterval(() => void checkForUpdate(), CHECK_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(CHECK_EVENT, checkForUpdate);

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
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(CHECK_EVENT, checkForUpdate);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    if (updating) return;
    setUpdating(true);
    setStep(1);
    try {
      if (next?.announcedBuildId) window.sessionStorage.setItem(APPLIED_STORAGE_KEY, next.announcedBuildId);
    } catch {
      // Depolama kapalı olabilir.
    }

    try {
      setStep(2);
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      setStep(3);
      if (navigator.serviceWorker) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (registration) => {
            registration.waiting?.postMessage({ type: "SKIP_WAITING" });
            await registration.update().catch(() => undefined);
            await registration.unregister().catch(() => undefined);
          }),
        );
      }
      setStep(4);
    } catch {
      // Temizleme başarısız olsa da yenileme en güncel sürümü ister.
    } finally {
      const url = new URL(window.location.href);
      url.searchParams.set("guncelleme", Date.now().toString(36));
      window.location.replace(url.toString());
    }
  }, [next, updating]);

  const open = staleAssets || next !== null;
  if (!open) return null;

  const steps = ["Önbellek temizleniyor", "Eski dosyalar kaldırılıyor", "Yeni sürüm hazırlanıyor", "Sayfa yenileniyor"];

  return (
    <Sheet
      open={open}
      onOpenChange={() => undefined}
      title="Güncelleme geldi"
      dismissible={false}
      overlayClassName="backdrop-blur-md"
      contentClassName="inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col overflow-y-auto rounded-[var(--radius-sheet)] border border-line bg-surface p-6 text-fg shadow-float"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="accent-gradient grid size-16 place-items-center rounded-2xl text-accent-fg shadow-card" aria-hidden="true">
          {updating ? <Loader2 className="size-7 animate-spin" /> : <Download className="size-7" />}
        </span>
        <div>
          <p className="eyebrow justify-center">SerialAnime</p>
          <h2 className="font-display text-2xl font-bold tracking-tight">Güncelleme Geldi</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {staleAssets
              ? "Bu sayfa eski bir sürümden kalmış ve bazı dosyalar artık bulunamıyor. Devam etmek için güncelle."
              : "Yeni sürüm yayında. Deneyimin bozulmaması için bu ekranı güncelleyerek geçebilirsin."}
          </p>
        </div>
      </div>

      {next ? (
        <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-accent" aria-hidden="true" />
            Sürüm {next.label}
            {next.channel !== "stable" ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.65rem] font-bold text-accent">{next.channel}</span>
            ) : null}
          </p>
          {next.notes.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {next.notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground">Performans ve kararlılık iyileştirmeleri.</p>
          )}
        </div>
      ) : null}

      {updating ? (
        <ol className="mt-4 space-y-2 rounded-xl border border-line bg-surface-2/50 p-3 text-sm">
          {steps.map((label, index) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={`grid size-5 place-items-center rounded-full text-[0.65rem] font-bold ${
                  step > index + 1 ? "bg-success text-white" : step === index + 1 ? "bg-accent text-accent-fg" : "bg-surface-3 text-muted-foreground"
                }`}
              >
                {step > index + 1 ? "✓" : index + 1}
              </span>
              <span className={step === index + 1 ? "font-semibold" : "text-muted-foreground"}>{label}</span>
            </li>
          ))}
        </ol>
      ) : null}

      <button
        type="button"
        onClick={() => void applyUpdate()}
        disabled={updating}
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-accent-fg transition-opacity disabled:opacity-70"
      >
        {updating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
        {updating ? "Güncelleniyor…" : "Güncelle"}
      </button>
      <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">
        Güncelleme sırasında oturumun ve şifreli mesaj anahtarların korunur.
      </p>
    </Sheet>
  );
}
