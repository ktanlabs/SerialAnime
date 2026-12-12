"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import { REPORT_REASONS, REPORT_REASON_LABELS, type ReportReason } from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";

interface ReportButtonProps {
  targetType: "post" | "comment";
  targetId: string;
}

const ERRORS: Record<string, string> = {
  unauthorized: "Şikayet etmek için giriş yapmalısın.",
  rate_limited: "Çok fazla şikayet gönderdin. Biraz sonra tekrar dene.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Lütfen tekrar dene.";

/** Gönderi/yorum üzerinde "Şikayet et": sebep seçimi + isteğe bağlı not. */
export function ReportButton({ targetType, targetId }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!reason || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, note }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setDone(true);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <IconButton label="Şikayet et" onClick={() => setOpen(true)}>
        <Flag className="size-[18px]" aria-hidden="true" />
      </IconButton>

      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setDone(false);
            setReason(null);
            setNote("");
            setError(null);
          }
        }}
        title="Şikayet et"
        contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-sheet bg-card text-foreground shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
          <h2 className="text-lg font-semibold">Şikayet et</h2>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>

        <div className="overflow-y-auto p-4">
          {done ? (
            <p role="status" className="rounded-surface bg-muted p-4 text-sm">
              Şikayetin alındı. İncelememiz için teşekkürler.
            </p>
          ) : (
            <>
              <div role="radiogroup" aria-label="Sebep" className="flex flex-col gap-1">
                {REPORT_REASONS.map((value) => (
                  <label key={value} className="flex min-h-11 items-center gap-3 rounded-surface px-2">
                    <input
                      type="radio"
                      name="reason"
                      checked={reason === value}
                      onChange={() => setReason(value)}
                      className="size-5 accent-[var(--accent)]"
                    />
                    {REPORT_REASON_LABELS[value]}
                  </label>
                ))}
              </div>

              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Eklemek istediğin bir şey var mı? (isteğe bağlı)"
                rows={3}
                className="mt-3 w-full resize-y rounded-surface border border-border bg-bg p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
              />

              {error ? (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => void submit()}
                disabled={!reason || submitting}
                className="mt-4 h-11 w-full rounded-control bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {submitting ? "Gönderiliyor…" : "Şikayeti gönder"}
              </button>
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
