"use client";

import { useCallback, useEffect, useState } from "react";

interface Row {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonHref: string | null;
  accent: string;
  active: boolean;
  endsAt: string | null;
  seenCount: number;
}

const ERRORS: Record<string, string> = {
  invalid_title: "Başlık 3–80 karakter olmalı.",
  invalid_description: "Açıklama en fazla 500 karakter olabilir.",
  invalid_image: "Görsel adresi https:// ya da /yol olmalı.",
  invalid_button: "Buton için https:// veya /yol bağlantısı ve en fazla 30 karakterlik etiket gerekir.",
  invalid_accent: "Renk seçimi geçersiz.",
  invalid_end: "Bitiş zamanı gelecekte olmalı.",
  forbidden: "Bu işlem için yetkin yok.",
};

const ACCENTS = [
  { value: "primary", label: "Ana renk" },
  { value: "sakura", label: "Sakura" },
  { value: "mikan", label: "Mikan" },
  { value: "ink", label: "Mürekkep" },
] as const;

const field = "h-11 w-full rounded-card border border-border bg-muted px-3 text-base";

const EMPTY = {
  title: "",
  description: "",
  imageUrl: "",
  buttonLabel: "",
  buttonHref: "",
  accent: "primary",
  endsAt: "",
};

function isoOrEmpty(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/**
 * Popup yönetimi: popup'lar kullanıcı başına bir kez gösterilir; "gördü" bilgisi
 * sunucuda kalıcıdır. Buradan yayınla, düzenle, kaldır ve kaç kişinin gördüğünü izle.
 */
export function PopupManager() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fetchRows = useCallback(async (): Promise<Row[]> => {
    const response = await fetch("/api/admin/popups");
    const data = (await response.json().catch(() => ({}))) as { popups?: Row[] };
    if (!response.ok || !data.popups) throw new Error();
    return data.popups;
  }, []);

  const load = useCallback(async () => {
    const next = await fetchRows().catch(() => null);
    if (next) setRows(next);
  }, [fetchRows]);

  useEffect(() => {
    let alive = true;
    fetchRows()
      .then((next) => {
        if (alive) setRows(next);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [fetchRows]);

  function reset() {
    setForm({ ...EMPTY });
    setEditingId(null);
  }

  async function submit() {
    setBusy(true);
    setStatus(null);
    try {
      const body = {
        title: form.title,
        description: form.description,
        imageUrl: form.imageUrl,
        buttonLabel: form.buttonLabel,
        buttonHref: form.buttonHref,
        accent: form.accent,
        endsAt: isoOrEmpty(form.endsAt),
        active: true,
      };
      const response = await fetch(editingId ? `/api/admin/popups/${editingId}` : "/api/admin/popups", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setStatus({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Kaydedilemedi. Tekrar dene." });
        return;
      }
      setStatus({ tone: "success", text: editingId ? "Popup güncellendi." : "Popup yayında." });
      reset();
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function setActive(row: Row, active: boolean) {
    const response = await fetch(`/api/admin/popups/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (response.ok) await load();
  }

  async function remove(row: Row) {
    if (!window.confirm(`"${row.title}" popup'ı silinsin mi? Görüldü kayıtları da silinir.`)) return;
    const response = await fetch(`/api/admin/popups/${row.id}`, { method: "DELETE" });
    if (response.ok) {
      if (editingId === row.id) reset();
      await load();
    }
  }

  function edit(row: Row) {
    setEditingId(row.id);
    setForm({
      title: row.title,
      description: row.description,
      imageUrl: row.imageUrl ?? "",
      buttonLabel: row.buttonLabel ?? "",
      buttonHref: row.buttonHref ?? "",
      accent: row.accent,
      endsAt: row.endsAt ? row.endsAt.slice(0, 16) : "",
    });
    setStatus(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 glass-card p-4">
        <p className="text-sm font-semibold">{editingId ? "Popup'ı düzenle" : "Yeni popup"}</p>
        <input
          className={field}
          placeholder="Başlık (3–80 karakter)"
          value={form.title}
          onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          aria-label="Popup başlığı"
        />
        <textarea
          className="min-h-20 w-full resize-y rounded-card border border-border bg-muted px-3 py-2 text-base"
          placeholder="Açıklama (isteğe bağlı, en fazla 500 karakter)"
          value={form.description}
          onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
          aria-label="Popup açıklaması"
        />
        <input
          className={field}
          placeholder="Görsel adresi (https://… ya da /gorsel.jpg)"
          value={form.imageUrl}
          onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))}
          aria-label="Görsel adresi"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            className={field}
            placeholder="Buton etiketi (isteğe bağlı)"
            value={form.buttonLabel}
            onChange={(event) => setForm((current) => ({ ...current, buttonLabel: event.target.value }))}
            aria-label="Buton etiketi"
          />
          <input
            className={field}
            placeholder="Buton bağlantısı (/yol ya da https://…)"
            value={form.buttonHref}
            onChange={(event) => setForm((current) => ({ ...current, buttonHref: event.target.value }))}
            aria-label="Buton bağlantısı"
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Vurgu rengi
            <select
              className={field}
              value={form.accent}
              onChange={(event) => setForm((current) => ({ ...current, accent: event.target.value }))}
            >
              {ACCENTS.map((accent) => (
                <option key={accent.value} value={accent.value}>
                  {accent.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Bitiş zamanı (isteğe bağlı)
            <input
              className={field}
              type="datetime-local"
              value={form.endsAt}
              onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))}
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="btn-play flex-1 text-sm disabled:opacity-50"
          >
            {busy ? "Kaydediliyor…" : editingId ? "Değişiklikleri kaydet" : "Popup'ı yayınla"}
          </button>
          {editingId ? (
            <button type="button" onClick={reset} className="h-11 rounded-control bg-muted px-4 text-sm font-semibold">
              Vazgeç
            </button>
          ) : null}
        </div>
        {status ? (
          <p
            role={status.tone === "danger" ? "alert" : "status"}
            className={`text-sm ${status.tone === "danger" ? "text-destructive" : "text-success"}`}
          >
            {status.text}
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-2">
        {(rows ?? []).map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-card bg-muted p-3 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{row.title}</span>
              <span className="text-xs text-muted-foreground">
                {row.active ? "Yayında" : "Kaldırıldı"} · {row.seenCount} kişi gördü
                {row.endsAt ? ` · bitiş ${new Date(row.endsAt).toLocaleString("tr-TR")}` : ""}
              </span>
            </span>
            <button type="button" onClick={() => edit(row)} className="h-10 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold">
              Düzenle
            </button>
            <button
              type="button"
              onClick={() => void setActive(row, !row.active)}
              className="h-10 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold"
            >
              {row.active ? "Kaldır" : "Yayınla"}
            </button>
            <button
              type="button"
              onClick={() => void remove(row)}
              className="h-10 shrink-0 rounded-control border border-foreground/12 bg-foreground/5 px-4 text-sm font-semibold text-destructive"
            >
              Sil
            </button>
          </li>
        ))}
        {rows !== null && rows.length === 0 ? (
          <li className="rounded-card border border-dashed border-border p-4 text-sm text-muted-foreground">
            Henüz popup yok. Yukarıdaki formdan ilkini yayınlayabilirsin.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
