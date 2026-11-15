"use client";

import { useCallback, useEffect, useState } from "react";

interface Row {
  id: string;
  message: string;
  tone: string;
  active: boolean;
  endsAt: string | null;
}

const ERRORS: Record<string, string> = {
  invalid_message: "Duyuru 3–200 karakter olmalı.",
  invalid_tone: "Tür geçersiz.",
  invalid_link: "Bağlantı https:// ya da /yol olmalı ve bir etiketi (en fazla 40 karakter) bulunmalı.",
  invalid_end: "Bitiş zamanı geçerli ve gelecekte olmalı.",
  forbidden: "Bu işlem için yetkin yok.",
};
const field = "h-11 w-full rounded-card border border-border bg-muted px-3 text-base";

/** Site genelindeki duyuru çubuğu: en yeni etkin duyuru gösterilir; kullanıcı kapatınca o duyuruyu bir daha görmez. */
export function AnnouncementManager() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState("info");
  const [linkHref, setLinkHref] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const fetchRows = useCallback(async (): Promise<Row[]> => {
    const response = await fetch("/api/admin/announcements");
    const data = (await response.json().catch(() => ({}))) as { announcements?: Row[] };
    if (!response.ok || !data.announcements) throw new Error();
    return data.announcements;
  }, []);

  const load = useCallback(async () => {
    const rows = await fetchRows().catch(() => null);
    if (rows) setRows(rows);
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

  async function create() {
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, tone, linkHref, linkLabel, endsAt: endsAt ? new Date(endsAt).toISOString() : "" }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setStatus({ tone: "danger", text: (data.error && ERRORS[data.error]) || "Eklenemedi. Tekrar dene." });
        return;
      }
      setMessage("");
      setLinkHref("");
      setLinkLabel("");
      setEndsAt("");
      setStatus({ tone: "success", text: "Duyuru yayında (önbellek nedeniyle görünmesi ~1 dk sürebilir)." });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function setActive(row: Row, active: boolean) {
    const response = await fetch(`/api/admin/announcements/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (response.ok) await load();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-card border border-border bg-card p-4">
        <input className={field} placeholder="Duyuru metni (en fazla 200 karakter)" value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Duyuru metni" />
        <select className={field} value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tür">
          <option value="info">Bilgi</option>
          <option value="warning">Uyarı</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input className={field} placeholder="Bağlantı (isteğe bağlı)" value={linkHref} onChange={(e) => setLinkHref(e.target.value)} aria-label="Bağlantı adresi" />
          <input className={field} placeholder="Bağlantı etiketi" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} aria-label="Bağlantı etiketi" />
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Bitiş zamanı (isteğe bağlı)
          <input className={field} type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </label>
        <button type="button" disabled={busy} onClick={() => void create()} className="h-11 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? "Yayınlanıyor…" : "Duyuruyu yayınla"}
        </button>
        {status ? (
          <p role={status.tone === "danger" ? "alert" : "status"} className={`text-sm ${status.tone === "danger" ? "text-destructive" : "text-success"}`}>
            {status.text}
          </p>
        ) : null}
      </div>
      <ul className="flex flex-col gap-2">
        {(rows ?? []).map((row) => (
          <li key={row.id} className="flex items-center gap-3 rounded-card bg-muted p-3 text-sm">
            <span className="min-w-0 flex-1">
              {row.message} <span className="text-muted-foreground">· {row.active ? "etkin" : "kapalı"}</span>
            </span>
            <button type="button" onClick={() => void setActive(row, !row.active)} className="h-10 shrink-0 rounded-lg bg-card px-4 text-sm font-semibold">
              {row.active ? "Kapat" : "Aç"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
