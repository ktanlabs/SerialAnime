"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Megaphone, Plus, Trash2 } from "lucide-react";
import {
  AdminAlert,
  AdminBadge,
  AdminCard,
  AdminEmpty,
  adminButtonClass,
  adminInputClass,
  adminLabelClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import { cn } from "@/lib/core/cn";

interface AnnouncementRow {
  id: string;
  message: string;
  tone: string;
  active: boolean;
  endsAt: string | null;
  createdAt: string;
}

const ERRORS: Record<string, string> = {
  invalid_message: "Mesaj 3–200 karakter olmalı.",
  invalid_link: "Bağlantı https:// ya da /yol olmalı ve etiketi en fazla 40 karakter olabilir.",
  invalid_end: "Bitiş zamanı gelecekte olmalı.",
  invalid_tone: "Duyuru tonu geçersiz.",
  forbidden: "Bu işlem için yetkin yok.",
};

export function AnnouncementManager() {
  const [rows, setRows] = useState<AnnouncementRow[] | null>(null);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "warning">("info");
  const [linkHref, setLinkHref] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/announcements", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as { announcements?: AnnouncementRow[] };
      if (response.ok && data.announcements) setRows(data.announcements);
      else setRows([]);
    } catch {
      setRows([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/announcements", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<{ announcements: AnnouncementRow[] }>) : Promise.reject()))
      .then((data) => {
        if (alive) setRows(data.announcements);
      })
      .catch(() => {
        if (alive) setRows([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function create() {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          tone,
          linkHref,
          linkLabel,
          endsAt: endsAt ? new Date(endsAt).toISOString() : "",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setStatus({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Duyuru oluşturulamadı." });
        return;
      }
      setMessage("");
      setLinkHref("");
      setLinkLabel("");
      setEndsAt("");
      setStatus({ tone: "success", text: "Duyuru yayınlandı." });
      await load();
    } catch {
      setStatus({ tone: "danger", text: "Bağlantı kurulamadı." });
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: AnnouncementRow) {
    const response = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, active: !row.active }),
    });
    if (response.ok) await load();
  }

  async function remove(row: AnnouncementRow) {
    if (!window.confirm("Bu duyuru kalıcı olarak silinsin mi?")) return;
    const response = await fetch("/api/admin/announcements", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id }),
    });
    if (response.ok) await load();
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)] xl:items-start">
      <AdminCard title="Yeni duyuru" description="Site üst şeridinde ve açılışta gösterilir; en yeni etkin duyuru kazanır." icon={Plus}>
        <div className="flex flex-col gap-3.5">
          <label className={adminLabelClass}>
            Mesaj
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={3}
              maxLength={200}
              placeholder="Örn. Yeni sezon kataloğu yayında!"
              className={cn(adminTextareaClass, "mt-1 font-normal")}
            />
            <span className="text-right text-[0.68rem] font-normal text-muted-foreground">{message.length}/200</span>
          </label>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className={adminLabelClass}>
              Ton
              <select value={tone} onChange={(event) => setTone(event.target.value as "info" | "warning")} className={cn(adminInputClass, "mt-1 font-normal")}>
                <option value="info">Bilgi</option>
                <option value="warning">Uyarı</option>
              </select>
            </label>
            <label className={adminLabelClass}>
              Bitiş (isteğe bağlı)
              <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className={cn(adminInputClass, "mt-1 font-normal")} />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className={adminLabelClass}>
              Bağlantı (isteğe bağlı)
              <input value={linkHref} onChange={(event) => setLinkHref(event.target.value)} placeholder="/duyurular veya https://…" className={cn(adminInputClass, "mt-1 font-normal")} />
            </label>
            <label className={adminLabelClass}>
              Bağlantı etiketi
              <input value={linkLabel} onChange={(event) => setLinkLabel(event.target.value)} placeholder="Örn. İncele" maxLength={40} className={cn(adminInputClass, "mt-1 font-normal")} />
            </label>
          </div>

          {message.trim().length >= 3 ? (
            <div className="rounded-xl border border-border bg-secondary/30 p-3">
              <p className="mb-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Önizleme</p>
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold",
                  tone === "warning" ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300" : "border-primary/25 bg-primary/8 text-foreground",
                )}
              >
                <BellRing className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{message}</span>
                {linkHref && linkLabel ? <span className="shrink-0 text-xs underline">{linkLabel}</span> : null}
              </div>
            </div>
          ) : null}

          {status ? <AdminAlert tone={status.tone === "success" ? "success" : "danger"}>{status.text}</AdminAlert> : null}

          <button type="button" onClick={() => void create()} disabled={busy || message.trim().length < 3} className={adminButtonClass("primary")}>
            <Megaphone className="size-4" aria-hidden="true" />
            {busy ? "Yayınlanıyor…" : "Duyuruyu yayınla"}
          </button>
        </div>
      </AdminCard>

      <AdminCard title="Duyurular" description="Etkin duyurular üst şeritte; kapatılanlar arşivde kalır." icon={Megaphone} padded={false}>
        {rows === null ? (
          <div className="space-y-2 p-4 sm:p-5">
            <div className="skeleton h-16" />
            <div className="skeleton h-16" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4 sm:p-5">
            <AdminEmpty icon={Megaphone} title="Henüz duyuru yok" description="İlk duyuruyu soldaki formdan oluştur." />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminBadge tone={row.tone === "warning" ? "warning" : "sky"}>{row.tone === "warning" ? "Uyarı" : "Bilgi"}</AdminBadge>
                    <AdminBadge tone={row.active ? "success" : "neutral"}>{row.active ? "Yayında" : "Kapalı"}</AdminBadge>
                    <span className="text-[0.68rem] text-muted-foreground">
                      {new Date(row.createdAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}
                      {row.endsAt ? ` · bitiş ${new Date(row.endsAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}` : ""}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-pretty">{row.message}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => void toggle(row)} className={adminButtonClass("secondary", "sm")}>
                    {row.active ? "Yayından kaldır" : "Yayınla"}
                  </button>
                  <button type="button" onClick={() => void remove(row)} aria-label="Duyuruyu sil" className={adminButtonClass("danger", "sm")}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
