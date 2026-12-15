"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, ShieldAlert, ToggleLeft } from "lucide-react";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  AdminEmpty,
  adminButtonClass,
} from "@/components/admin/AdminUI";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/core/cn";

interface Flag {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
}

const MAINTENANCE_KEYS = new Set(["maintenance_mode", "maintenance_catalog", "maintenance_community"]);

export function FlagManager() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchFlags = useCallback(async (): Promise<Flag[]> => {
    const response = await fetch("/api/admin/flags", { cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as { flags?: Flag[] };
    if (!response.ok || !data.flags) throw new Error();
    return data.flags;
  }, []);

  const load = useCallback(async () => {
    try {
      setFlags(await fetchFlags());
      setError(null);
    } catch {
      setError("Bayraklar yüklenemedi.");
    }
  }, [fetchFlags]);

  useEffect(() => {
    let alive = true;
    fetchFlags()
      .then((rows) => {
        if (alive) setFlags(rows);
      })
      .catch(() => {
        if (alive) setError("Bayraklar yüklenemedi.");
      });
    return () => {
      alive = false;
    };
  }, [fetchFlags]);

  async function toggle(flag: Flag) {
    setBusyKey(flag.key);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/flags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: flag.key, enabled: !flag.enabled }),
      });
      if (!response.ok) throw new Error();
      setNotice(`${flag.label} ${flag.enabled ? "kapatıldı" : "açıldı"}. Değişiklik en geç 15 saniye içinde uygulanır.`);
      await load();
    } catch {
      setError("Değiştirilemedi. Tekrar dene.");
    } finally {
      setBusyKey(null);
    }
  }

  if (flags === null) {
    return error ? <AdminAlert tone="danger">{error}</AdminAlert> : <div className="grid gap-3 sm:grid-cols-2"><div className="skeleton h-24" /><div className="skeleton h-24" /></div>;
  }

  const maintenance = flags.filter((flag) => MAINTENANCE_KEYS.has(flag.key));
  const features = flags.filter((flag) => !MAINTENANCE_KEYS.has(flag.key));
  const activeMaintenance = maintenance.filter((flag) => flag.enabled);

  return (
    <div className="flex flex-col gap-4">
      {activeMaintenance.length > 0 ? (
        <AdminAlert tone="warning" className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-bold">Bakım etkin:</span> {activeMaintenance.map((flag) => flag.label).join(", ")}. Yönetim izni olanlar siteyi normal kullanmaya devam eder.
          </span>
        </AdminAlert>
      ) : null}
      {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}
      {error ? <AdminAlert tone="danger">{error}</AdminAlert> : null}

      <AdminCard
        title="Bakım anahtarları"
        description="Siteyi veya yalnızca bir bölümü anında bakım ekranına al."
        icon={ShieldAlert}
        tone={activeMaintenance.length > 0 ? "danger" : "default"}
        action={
          <button type="button" onClick={() => void load()} className={adminButtonClass("ghost", "sm")} aria-label="Yenile">
            <RefreshCw className="size-3.5" aria-hidden="true" /> Yenile
          </button>
        }
        padded={false}
      >
        <ul className="divide-y divide-border/70">
          {maintenance.map((flag) => (
            <li key={flag.key} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-bold">{flag.label}</p>
                  <AdminBadge tone={flag.enabled ? "danger" : "success"}>{flag.enabled ? "Etkin" : "Kapalı"}</AdminBadge>
                  <span className="font-mono text-[0.65rem] text-muted-foreground/70">{flag.key}</span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{flag.description}</p>
              </div>
              <Switch checked={flag.enabled} onChange={() => void toggle(flag)} disabled={busyKey !== null} label={flag.label} />
            </li>
          ))}
        </ul>
      </AdminCard>

      <AdminCard title="Topluluk anahtarları" description="Yeni içerik üretimini durdur; okuma her zaman açık kalır." icon={ToggleLeft} padded={false}>
        {features.length === 0 ? (
          <div className="p-4 sm:p-5"><AdminEmpty icon={ToggleLeft} title="Bayrak yok" description="Tanımlı özellik bayrağı bulunmuyor." /></div>
        ) : (
          <ul className="divide-y divide-border/70">
            {features.map((flag) => (
              <li key={flag.key} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold">{flag.label}</p>
                    <AdminBadge tone={flag.enabled ? "success" : "neutral"}>{flag.enabled ? "Açık" : "Kapalı"}</AdminBadge>
                    <span className={cn("font-mono text-[0.65rem]", "text-muted-foreground/70")}>{flag.key}</span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{flag.description}</p>
                </div>
                <Switch checked={flag.enabled} onChange={() => void toggle(flag)} disabled={busyKey !== null} label={flag.label} />
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <p className="rounded-xl border border-border/70 bg-secondary/25 px-3.5 py-2.5 text-[0.72rem] leading-relaxed text-muted-foreground">
        Bayrak değişiklikleri 15 saniyelik önbellek nedeniyle kısa bir gecikmeyle uygulanır. Bakım modu açıkken giriş ve kayıt ekranları açık kalır; böylece yönetici bakımı kapatabilir.
      </p>
    </div>
  );
}
