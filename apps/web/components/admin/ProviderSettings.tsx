"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CircleSlash, Loader2, Timer } from "lucide-react";
import { Badge } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/Switch";

/** Sunucudan gelen satır (tarihler ISO metin olarak geçer). */
export interface ProviderRow {
  name: string;
  enabled: boolean;
  priority: number;
  failures: number;
  successes: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastDurationMs: number | null;
  /** Devre açık: üst üste düştüğü için şu an atlanıyor. */
  open: boolean;
}

const ERRORS: Record<string, string> = {
  invalid_provider: "Bu sağlayıcı tanınmıyor.",
  invalid_body: "Değişiklik gönderilmedi.",
  forbidden: "Bu işlem için katalog düzenleme iznin yok.",
  unauthorized: "Oturumun sona ermiş. Yeniden giriş yap.",
};

function timeLabel(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * Sağlayıcı ayarları: kapat/aç ve sırayı değiştir.
 *
 * Amaç kod dağıtmadan tepki vermek: bir site bozulduğunda kapatılır, oynatıcı orayı denemez.
 * Devre kesici üst üste 3 başarısızlıktan sonra sağlayıcıyı 30 dakika kendiliğinden atlar.
 */
export function ProviderSettings({ initial }: { initial: ProviderRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<ProviderRow[]>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function save(name: string, patch: { enabled?: boolean; priority?: number }) {
    setBusy(name);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/player-providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...patch }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; providers?: ProviderRow[] };
      if (!response.ok) {
        setMessage({ tone: "danger", text: ERRORS[data.error ?? ""] ?? "Değişiklik kaydedilemedi." });
        return;
      }
      if (Array.isArray(data.providers)) setRows(data.providers);
      setMessage({ tone: "success", text: `${name} güncellendi.` });
      router.refresh();
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {message ? (
        <p
          role="status"
          className={
            message.tone === "success"
              ? "rounded-control border border-primary/30 bg-primary/10 px-3 py-2 text-sm"
              : "rounded-control border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          }
        >
          {message.text}
        </p>
      ) : null}

      <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-surface border bg-card shadow-surface">
        {rows.map((row) => (
          <li key={row.name} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold">{row.name}</span>
                {row.open ? (
                  <Badge tone="danger">
                    <CircleSlash className="mr-1 size-3" aria-hidden="true" />
                    Geçici atlanıyor
                  </Badge>
                ) : null}
                {!row.enabled ? <Badge tone="neutral">Kapalı</Badge> : null}
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Timer className="size-3" aria-hidden="true" />
                  {row.lastDurationMs === null ? "süre yok" : `${row.lastDurationMs} ms`}
                </span>
                <span>başarı {row.successes}</span>
                <span>ardışık hata {row.failures}</span>
                <span>son başarı {timeLabel(row.lastSuccessAt)}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold">
                Sıra
                <input
                  type="number"
                  min={0}
                  max={999}
                  defaultValue={row.priority}
                  aria-label={`${row.name} sırası`}
                  onBlur={(event) => {
                    const value = Number(event.target.value);
                    if (!Number.isFinite(value) || value === row.priority) return;
                    void save(row.name, { priority: Math.max(0, Math.min(999, Math.trunc(value))) });
                  }}
                  className="h-8 w-16 rounded-control border border-foreground/12 bg-foreground/5 px-2 text-sm outline-none focus:border-primary"
                />
              </label>
              <Switch
                checked={row.enabled}
                disabled={busy === row.name}
                label={`${row.name} açık`}
                onChange={(checked) => void save(row.name, { enabled: checked })}
              />
              {busy === row.name ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-muted-foreground">
        Küçük sıra önce denenir. Kapalı sağlayıcı hiç denenmez; üst üste üç kez düşen sağlayıcı 30 dakika
        kendiliğinden atlanır. Değişiklik bir sonraki çözümlemede geçerli olur.
      </p>
    </div>
  );
}
