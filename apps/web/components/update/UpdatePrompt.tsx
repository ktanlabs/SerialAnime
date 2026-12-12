"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { shouldPromptRelease, shouldPromptUpdate, type VersionInfo } from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";

/** Yayın duyurusu sık yoklanır: yeni sürüm herkese en geç bir dakikada ulaşır. */
const CHECK_INTERVAL_MS = 60 * 1000;
const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const CURRENT_BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME ?? null;
/**
 * Bu cihazın en son gördüğü YAYIN kimliği ve uyguladığı derleme. Yerelde (localStorage) tutulur:
 * sekmeler arasında paylaşılır ve yenilemeden sonra da aynı duyuru için ekran tekrar açılmaz.
 */
const ACK_RELEASE_KEY = "serialanime_update_ack_release";
const ACK_BUILD_KEY = "serialanime_update_ack_build";
const CHECK_EVENT = "serialanime:check-update";
const CHUNK_ERROR_RE =
  /ChunkLoadError|Loading chunk [^\s]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i;

function readNumber(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function writeNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* depolama kapalıysa döngü koruması yalnızca bu sekmede çalışır */
  }
}

/**
 * Zorunlu güncelleme ekranı.
 *
 * İki tetikleyici var:
 *  1. Yönetici yeni bir sürüm YAYINLADIĞINDA (sunucudaki yayın kimliği bu cihazın gördüğünden yeni).
 *     Yeni dağıtım gerekmez; yayın anı yeter.
 *  2. Bu sekme silinmiş bir chunk'a takıldığında (eski sekme, yeni derleme).
 *
 * Ekran kapatılamaz. \"Güncelle\" tüm site önbelleklerini (Cache Storage), service worker kayıtlarını
 * ve tarayıcı HTTP önbelleğini atlar; sayfa en güncel sürümü ister. Bu, \"değişiklik görünmüyor\"
 * sorununun asıl çözümüdür.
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

      const acknowledged = readNumber(ACK_RELEASE_KEY);
      if (acknowledged === null) {
        /*
         * İLK ZİYARET: mevcut duyuru "görülmüş" sayılır. Aksi hâlde siteye ilk kez gelen herkes
         * daha hiçbir şey yapmadan "Güncelleme geldi" ekranıyla karşılaşırdı. Bundan SONRAKİ
         * yayınlar ekranı açar.
         */
        // Hiç yayın yoksa 0 yazılır: İLK yayın (id ≥ 1) bu cihazda ekranı açar.
        writeNumber(ACK_RELEASE_KEY, info.releaseId ?? 0);
      } else if (
        shouldPromptRelease({
          releaseId: info.releaseId ?? null,
          acknowledgedReleaseId: acknowledged,
        })
      ) {
        setNext(info);
        return;
      }

      const buildPending = shouldPromptUpdate({
        clientBuildId: CURRENT_BUILD,
        clientBuildTime: CURRENT_BUILD_TIME,
        announcedBuildId: info.announcedBuildId,
        announcedBuildTime: info.announcedBuildTime,
      });
      if (!buildPending) return;
      // Bu derlemeyi zaten güncellediysek aynı duyuru için tekrar gösterme.
      if (readNumber(ACK_BUILD_KEY) === Date.parse(info.announcedBuildTime ?? "")) return;
      setNext(info);
    } catch {
      // Çevrimdışı ya da geçici hata: sonraki yoklamayı bekle.
    }
  }, []);

  useEffect(() => {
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

    // Döngü koruması: bu duyuru/derleme bundan sonra tekrar ekran açmaz.
    if (next?.releaseId != null) writeNumber(ACK_RELEASE_KEY, next.releaseId);
    if (next?.announcedBuildTime) writeNumber(ACK_BUILD_KEY, Date.parse(next.announcedBuildTime));

    try {
      setStep(2);
      // 1) Cache Storage (PWA/service worker tarafından yazılan her şey).
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      setStep(3);
      // 2) Service worker: bekleyeni devreye al, kayıtları bırak (eski kabuk araya girmesin).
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

  const steps = [
    "Önbellek temizleniyor",
    "Eski dosyalar kaldırılıyor",
    "Yeni sürüm hazırlanıyor",
    "Sayfa yenileniyor",
  ];

  return (
    <Sheet
      open={open}
      onOpenChange={() => undefined}
      title="Güncelleme geldi"
      dismissible={false}
      overlayClassName="backdrop-blur-md"
      contentClassName="inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col overflow-y-auto rounded-surface border bg-card p-6 text-foreground shadow-float"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          className="accent-gradient grid size-16 place-items-center rounded-surface text-primary-foreground shadow-key"
          aria-hidden="true"
        >
          {updating ? <Loader2 className="size-7 animate-spin" /> : <Download className="size-7" />}
        </span>
        <div>
          <p className="kicker normal-case justify-center">SerialAnime</p>
          <h2 className="text-2xl font-bold tracking-tight">Güncelleme Geldi</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {staleAssets
              ? "Bu sayfa eski bir sürümden kalmış ve bazı dosyalar artık bulunamıyor. Devam etmek için güncelle."
              : "Yeni sürüm yayında. Değişikliklerin görünmesi için önbelleği temizleyip sayfayı yenile."}
          </p>
        </div>
      </div>

      {next ? (
        <div className="mt-4 rounded-surface border border-border bg-muted/60 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Sürüm {next.label}
            {next.channel !== "stable" ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.65rem] font-bold text-primary">
                {next.channel}
              </span>
            ) : null}
          </p>
          {next.notes.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {next.notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span
                    className="mt-1.5 size-1 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Performans ve kararlılık iyileştirmeleri.
            </p>
          )}
        </div>
      ) : null}

      {updating ? (
        <ol className="mt-4 space-y-2 rounded-surface border border-border bg-muted/50 p-3 text-sm">
          {steps.map((label, index) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={`grid size-5 place-items-center rounded-full text-[0.65rem] font-bold ${
                  step > index + 1
                    ? "bg-success text-white"
                    : step === index + 1
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground"
                }`}
              >
                {step > index + 1 ? "✓" : index + 1}
              </span>
              <span className={step === index + 1 ? "font-semibold" : "text-muted-foreground"}>
                {label}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      <button
        type="button"
        onClick={() => void applyUpdate()}
        disabled={updating}
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-primary px-6 text-sm font-bold text-primary-foreground transition-opacity disabled:opacity-70"
      >
        {updating ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw className="size-4" aria-hidden="true" />
        )}
        {updating ? "Güncelleniyor…" : "Güncelle"}
      </button>
      <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">
        Güncelleme site önbelleğini temizler; oturumun açık kalır.
      </p>
    </Sheet>
  );
}
