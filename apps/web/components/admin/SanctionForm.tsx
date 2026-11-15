"use client";

import { useState, type FormEvent } from "react";
import { SANCTION_LABELS, SANCTION_TYPES, type SanctionType } from "@serialanime/shared";

const ERRORS: Record<string, string> = {
  forbidden: "Bu yaptırım türü için yetkin yok.",
  not_found: "Bu kullanıcı adıyla bir kullanıcı bulunamadı.",
  expires_at_required: "Geçici yasaklama için bitiş tarihi gerekli.",
  invalid_expires_at: "Bitiş tarihi gelecekte olmalı.",
};

/** Kullanıcı adıyla yaptırım verir. Her yaptırım türü kendi iznini ister (sunucu tarafında zorlanır). */
export function SanctionForm() {
  const [username, setUsername] = useState("");
  const [type, setType] = useState<SanctionType>("warn");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !username.trim() || !reason.trim()) return;

    setSubmitting(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/sanctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          type,
          reason: reason.trim(),
          ...(type === "temp_ban" && expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "İşlem tamamlanamadı." });
        return;
      }
      setMessage({ tone: "success", text: `${SANCTION_LABELS[type]} uygulandı.` });
      setReason("");
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setSubmitting(false);
    }
  }

  const field = "h-11 rounded-xl border border-border bg-bg px-3 font-normal outline-none focus:border-primary";

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Kullanıcı adı
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" spellCheck={false} className={field} />
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Yaptırım
        <select value={type} onChange={(e) => setType(e.target.value as SanctionType)} className={field}>
          {SANCTION_TYPES.map((value) => (
            <option key={value} value={value}>
              {SANCTION_LABELS[value]}
            </option>
          ))}
        </select>
      </label>

      {type === "temp_ban" ? (
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Bitiş tarihi
          <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={field} />
        </label>
      ) : null}

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Gerekçe (denetim günlüğüne yazılır)
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="resize-y rounded-xl border border-border bg-bg p-3 font-normal outline-none focus:border-primary" />
      </label>

      {message ? (
        <p role={message.tone === "danger" ? "alert" : "status"} className={`text-sm ${message.tone === "danger" ? "text-destructive" : "text-success"}`}>
          {message.text}
        </p>
      ) : null}

      <button type="submit" disabled={submitting || !username.trim() || !reason.trim()} className="h-11 rounded-lg bg-destructive text-sm font-semibold text-white disabled:opacity-50">
        {submitting ? "Uygulanıyor…" : "Uygula"}
      </button>
    </form>
  );
}
