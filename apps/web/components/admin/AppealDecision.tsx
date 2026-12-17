"use client";

import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { adminButtonClass, adminInputClass } from "@/components/admin/AdminUI";

/** Bekleyen ban itirazını kabul eder (ban kalkar) veya reddeder; karar kullanıcıya bildirilir. */
export function AppealDecision({ sanctionId }: { sanctionId: number }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [done, setDone] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    if (busy) return;
    setBusy(decision);
    setError(null);
    try {
      const response = await fetch(`/api/admin/sanctions/${sanctionId}/appeal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: note.trim() || undefined }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error === "no_pending_appeal" ? "Bu itiraz zaten sonuçlanmış." : "İşlem tamamlanamadı.");
        return;
      }
      setDone(decision);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(null);
    }
  }

  if (done) {
    return (
      <p className="mt-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
        {done === "approve" ? "İtiraz kabul edildi; ban kaldırıldı." : "İtiraz reddedildi."}
      </p>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Karar notu (isteğe bağlı, kullanıcıya bildirilir)"
        aria-label="İtiraz karar notu"
        className={adminInputClass}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void decide("approve")}
          disabled={busy !== null}
          className={adminButtonClass("primary", "sm")}
        >
          {busy === "approve" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
          İtirazı kabul et
        </button>
        <button
          type="button"
          onClick={() => void decide("reject")}
          disabled={busy !== null}
          className={adminButtonClass("danger", "sm")}
        >
          {busy === "reject" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
          Reddet
        </button>
      </div>
    </div>
  );
}
