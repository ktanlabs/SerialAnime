"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { Switch } from "@/components/ui/Switch";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  adminButtonClass,
  adminHintClass,
  adminInputClass,
  adminLabelClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import { cn } from "@/lib/core/cn";

export interface SettingDef {
  key: string;
  group: string;
  label: string;
  description: string;
  type: "text" | "textarea" | "number" | "boolean" | "url";
  default: string;
  maxLength?: number;
  min?: number;
  max?: number;
}

export function SettingsManager({
  definitions,
  initial,
}: {
  definitions: SettingDef[];
  initial: Record<string, string>;
}) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [saved, setSaved] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, SettingDef[]>();
    for (const def of definitions) {
      const list = map.get(def.group) ?? [];
      list.push(def);
      map.set(def.group, list);
    }
    return [...map.entries()].map(([label, items]) => ({ label, items }));
  }, [definitions]);

  const [tab, setTab] = useState(groups[0]?.label ?? "");

  const dirtyKeys = definitions.filter((def) => (values[def.key] ?? "") !== (saved[def.key] ?? "")).map((def) => def.key);
  const dirtySet = new Set(dirtyKeys);

  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setMessage(null);
  }

  function resetToDefaults() {
    setValues(Object.fromEntries(definitions.map((def) => [def.key, def.default])));
    setMessage(null);
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {};
      for (const def of definitions) {
        const raw = values[def.key] ?? def.default;
        if (def.type === "boolean") payload[def.key] = raw === "true";
        else if (def.type === "number") payload[def.key] = Number(raw);
        else payload[def.key] = raw;
      }
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { settings?: Record<string, string>; error?: string };
      if (!response.ok || !data.settings) {
        setMessage({
          tone: "danger",
          text: data.error === "invalid_settings" ? "Bazı alanlar geçersiz. Sayı sınırlarını, adres biçimini ve uzunlukları kontrol et." : "Ayarlar kaydedilemedi. Tekrar dene.",
        });
        return;
      }
      setValues(data.settings);
      setSaved(data.settings);
      setMessage({ tone: "success", text: "Site ayarları kaydedildi ve denetim günlüğüne yazıldı." });
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setBusy(false);
    }
  }

  const visible = groups.find((group) => group.label === tab)?.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Ayar grupları" className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card p-2 lg:sticky lg:top-20 lg:flex-col lg:overflow-visible">
          {groups.map((group) => (
            <button
              key={group.label}
              type="button"
              onClick={() => setTab(group.label)}
              aria-current={tab === group.label ? "true" : undefined}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold transition",
                tab === group.label ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span className="min-w-0 flex-1 truncate">{group.label}</span>
              <span className={cn("text-[0.65rem] tabular-nums", tab === group.label ? "text-primary-foreground/75" : "text-muted-foreground/70")}>
                {group.items.length}
              </span>
            </button>
          ))}
        </nav>

        <AdminCard
          title={tab}
          description="Değişiklikler kaydedilene kadar sitede uygulanmaz."
          icon={SlidersHorizontal}
          action={
            dirtyKeys.length > 0 ? (
              <AdminBadge tone="warning">{dirtyKeys.length} kaydedilmedi</AdminBadge>
            ) : (
              <AdminBadge tone="success">Güncel</AdminBadge>
            )
          }
        >
          <div className="flex flex-col gap-5">
            {visible.map((def) => {
              const value = values[def.key] ?? def.default;
              const dirty = dirtySet.has(def.key);
              return (
                <div key={def.key} className={cn("rounded-xl border p-3.5 transition sm:p-4", dirty ? "border-primary/35 bg-primary/[0.035]" : "border-border/70")}>
                  {def.type === "boolean" ? (
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-bold">
                          {def.label}
                          {dirty ? <AdminBadge tone="warning">değişti</AdminBadge> : null}
                        </p>
                        <p className={cn(adminHintClass, "mt-1")}>{def.description}</p>
                      </div>
                      <Switch
                        checked={value === "true"}
                        onChange={(next) => setValue(def.key, next ? "true" : "false")}
                        label={def.label}
                      />
                    </div>
                  ) : (
                    <label className={adminLabelClass}>
                      <span className="flex flex-wrap items-center gap-2">
                        {def.label}
                        {dirty ? <AdminBadge tone="warning">değişti</AdminBadge> : null}
                        <span className="ml-auto hidden font-mono text-[0.68rem] font-normal text-muted-foreground/70 sm:inline">{def.key}</span>
                      </span>
                      {def.type === "textarea" ? (
                        <textarea
                          value={value}
                          onChange={(event) => setValue(def.key, event.target.value)}
                          rows={3}
                          maxLength={def.maxLength}
                          className={cn(adminTextareaClass, "mt-1 font-normal")}
                        />
                      ) : (
                        <input
                          type={def.type === "number" ? "number" : "text"}
                          value={value}
                          min={def.min}
                          max={def.max}
                          maxLength={def.maxLength}
                          onChange={(event) => setValue(def.key, event.target.value)}
                          className={cn(adminInputClass, "mt-1 font-normal")}
                        />
                      )}
                      <span className={adminHintClass}>{def.description}</span>
                    </label>
                  )}
                </div>
              );
            })}

            {message ? (
              <AdminAlert tone={message.tone === "success" ? "success" : "danger"} className="flex items-center gap-2">
                {message.tone === "success" ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : null}
                {message.text}
              </AdminAlert>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
              <button type="button" disabled={busy} onClick={() => void save()} className={adminButtonClass("primary")}>
                <Save className="size-4" aria-hidden="true" />
                {busy ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
              </button>
              <button type="button" onClick={resetToDefaults} className={adminButtonClass("secondary")}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Varsayılanlara dön
              </button>
              <span className="ml-auto text-[0.7rem] text-muted-foreground">
                {dirtyKeys.length > 0 ? `${dirtyKeys.length} alan kaydedilmeyi bekliyor` : "Kaydedilecek değişiklik yok"}
              </span>
            </div>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
