"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { Switch } from "@/components/ui/Switch";

const COOKIE = "sa_safe_mode";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSafeMode(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((part) => part === `${COOKIE}=1`);
}

function writeSafeMode(next: boolean) {
  document.cookie = `${COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  for (const listener of listeners) listener();
}

/**
 * Safe Mode: ecchi türündeki başlıkları ana sayfa, katalog, arama ve önerilerden çıkarır.
 * Tercih cihaz bazlı bir çerezde tutulur; sunucu her istekte bunu okuyup sorgulara uygular.
 */
export function SafeModeSetting() {
  const router = useRouter();
  const enabled = useSyncExternalStore(subscribe, readSafeMode, () => false);

  function toggle(next: boolean) {
    writeSafeMode(next);
    router.refresh();
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-primary" aria-hidden="true">
        <Shield className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Safe Mode</p>
        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
          Ecchi türündeki başlıkları ana sayfa, katalog ve aramalardan gizler. 18+ içerik tercihinden bağımsız çalışır.
        </p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-muted-foreground">{enabled ? "Açık" : "Kapalı"}</span>
          <Switch checked={enabled} onChange={toggle} label="Safe Mode" />
        </div>
      </div>
    </div>
  );
}
