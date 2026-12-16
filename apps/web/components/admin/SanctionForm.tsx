"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Gavel } from "lucide-react";
import { SANCTION_LABELS, SANCTION_TYPES, type SanctionType } from "@serialanime/shared";
import {
  AdminAlert,
  adminButtonClass,
  adminInputClass,
  adminLabelClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";

const ERRORS: Record<string, string> = {
  forbidden: "Bu yaptırım türü için yetkin yok.",
  not_found: "Bu kullanıcı adıyla bir kullanıcı bulunamadı.",
  expires_at_required: "Geçici yasaklama için bitiş tarihi gerekli.",
  invalid_expires_at: "Bitiş tarihi gelecekte olmalı.",
  invalid_body: "Form alanlarını kontrol et.",
};

/** Kullanıcı adıyla yaptırım verir. Her yaptırım türü kendi iznini ister (sunucu tarafında zorlanır). */
export function SanctionForm({ allowedTypes }: { allowedTypes?: readonly SanctionType[] }) {
  const types: readonly SanctionType[] = allowedTypes && allowedTypes.length > 0 ? allowedTypes : SANCTION_TYPES;
  const [username, setUsername] = useState("");
  const [type, setType] = useState<SanctionType>(types[0] ?? "warn");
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
          ...((type === "temp_ban" || type === "chat_ban") && expiresAt
            ? { expiresAt: new Date(expiresAt).toISOString() }
            : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage({ tone: "danger", text: (data.error && ERRORS[data.error]) || "İşlem tamamlanamadı." });
        return;
      }
      setMessage({ tone: "success", text: `${SANCTION_LABELS[type]} uygulandı.` });
      setReason("");
      setUsername("");
      setExpiresAt("");
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <label className={adminLabelClass}>
        Kullanıcı adı
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoCapitalize="none"
          spellCheck={false}
          placeholder="kullaniciadi"
          className={adminInputClass}
        />
      </label>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={adminLabelClass}>
          Yaptırım
          <select value={type} onChange={(event) => setType(event.target.value as SanctionType)} className={adminInputClass}>
            {types.map((value) => (
              <option key={value} value={value}>
                {SANCTION_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        {type === "temp_ban" || type === "chat_ban" ? (
          <label className={adminLabelClass}>
            Bitiş tarihi {type === "chat_ban" ? "(boş bırakılırsa süresiz)" : ""}
            <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className={adminInputClass} />
          </label>
        ) : null}
      </div>

      <label className={adminLabelClass}>
        Gerekçe
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          placeholder="Denetim günlüğüne yazılacak kısa açıklama"
          className={adminTextareaClass}
        />
      </label>

      {message ? <AdminAlert tone={message.tone}>{message.text}</AdminAlert> : null}

      <button
        type="submit"
        disabled={submitting || !username.trim() || !reason.trim()}
        className={adminButtonClass("danger")}
      >
        {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Gavel className="size-4" aria-hidden="true" />}
        {submitting ? "Uygulanıyor…" : "Yaptırımı uygula"}
      </button>
    </form>
  );
}
