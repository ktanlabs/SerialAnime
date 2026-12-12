"use client";

import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { BUG_REPORT_ERROR_MESSAGES, validateBugReport, type BugReportError } from "@serialanime/shared";
import { Callout } from "@/components/ui/kit";

const APP_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

const FIELD =
  "h-12 w-full rounded-control bg-muted/50 px-3.5 text-base font-normal ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";
const AREA =
  "w-full resize-y rounded-control bg-muted/50 p-3 text-base font-normal ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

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
      <Callout tone="success" icon={CheckCircle2}>
        Bildirimin için teşekkürler, inceleyeceğiz. Ek bilgiye ihtiyaç duyarsak bu bildirim üzerinden döneriz.
      </Callout>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Kısa başlık
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ör. Bölüm sayfasında oynatıcı açılmıyor"
          className={FIELD}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Ne oldu?
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          placeholder="Ne yaptın, ne bekliyordun, bunun yerine ne oldu?"
          className={AREA}
        />
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Sürüm bilgisi ve geldiğin sayfa otomatik olarak eklenir.
      </p>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="h-12 rounded-control bg-primary font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50"
      >
        {submitting ? "Gönderiliyor…" : "Gönder"}
      </button>
    </form>
  );
}
