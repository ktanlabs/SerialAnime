"use client";

import { useEffect, useState } from "react";
import { Check, Download, Loader2, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * "Uygulamayı indir" düğmesi.
 *
 * Tarayıcı kurulum istemini (`beforeinstallprompt`) yakalar ve tek dokunuşla açar. Tarayıcı bu
 * olayı desteklemiyorsa (iOS Safari gibi) düğme, elle kurulum adımlarını gösteren bağlantıya döner.
 */
export function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // Durumu effect gövdesinde senkron güncellemeyiz: bir sonraki göreve bırakılır.
    const detectInstalled = window.setTimeout(() => {
      if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    }, 0);
    return () => {
      window.clearTimeout(detectInstalled);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return (
      <p className="inline-flex h-12 items-center gap-2 rounded-control bg-success/12 px-4 text-sm font-semibold text-success">
        <Check className="size-4" aria-hidden="true" />
        Uygulama bu cihazda kurulu
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (!promptEvent) return;
        setInstalling(true);
        void promptEvent
          .prompt()
          .then(() => promptEvent.userChoice)
          .catch(() => undefined)
          .finally(() => setInstalling(false));
      }}
      disabled={!promptEvent || installing}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-70"
    >
      {installing ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : promptEvent ? (
        <Download className="size-4" aria-hidden="true" />
      ) : (
        <Smartphone className="size-4" aria-hidden="true" />
      )}
      {promptEvent ? (installing ? "Kuruluyor…" : "Uygulamayı yükle") : "Adımları aşağıda gör"}
    </button>
  );
}
