"use client";

import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BUG_REPORT_ERROR_MESSAGES, validateBugReport, type BugReportError } from "@serialanime/shared";

const APP_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** Hata bildir: başlık + açıklama; sürüm/derleme kimliği ve geldiğin sayfa otomatik eklenir. */
export function BugReportForm({ referrerPath }: { referrerPath: string | null }) {
  const pathname = usePathname();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const pageUrl = referrerPath ?? pathname;
    const check = validateBugReport({ title, description, pageUrl });
    if (!check.ok) {
      setError(BUG_REPORT_ERROR_MESSAGES[check.error as BugReportError]);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/bug-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...check.value, buildId: APP_BUILD }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error === "rate_limited" ? "Kısa sürede çok fazla bildirim gönderdin. Biraz sonra tekrar dene." : "Gönderilemedi. Lütfen tekrar dene.");
        return;
      }
      setDone(true);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-card border border-border bg-card p-5 text-sm">
        Bildirimin için teşekkürler, inceleyeceğiz.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Kısa başlık
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 rounded-xl border border-border bg-card px-4 font-normal outline-none focus:border-primary" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Ne oldu?
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          className="resize-y rounded-xl border border-border bg-card p-3 font-normal outline-none focus:border-primary"
        />
      </label>
      <p className="text-xs text-muted-foreground">Sürüm bilgisi ve geldiğin sayfa otomatik olarak eklenir.</p>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={submitting} className="h-12 rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-50">
        {submitting ? "Gönderiliyor…" : "Gönder"}
      </button>
    </form>
  );
}
