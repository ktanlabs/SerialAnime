"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { DMCA_FIELD_ERROR_MESSAGES, validateDmcaForm, type DmcaFieldError } from "@serialanime/shared";
import { Callout } from "@/components/ui/kit";

const SERVER_ERRORS: Record<string, string> = {
  rate_limited: "Kısa sürede çok fazla talep gönderdin. Biraz sonra tekrar dene.",
};

const CHECKBOX_CLASS =
  "mt-0.5 size-5 shrink-0 rounded accent-[var(--accent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";

/**
 * Telif hakkı içerik kaldırma talebi formu. Bu form bir hukuki tavsiye SUNMAZ: yalnızca talebin
 * yasal olarak gereken bilgileri içerdiğini kontrol eder; talebin geçerliliğine ekibimiz karar verir.
 */
export function DmcaForm() {
  const [values, setValues] = useState({
    complainantName: "",
    complainantEmail: "",
    copyrightedWork: "",
    infringingLocation: "",
    signature: "",
  });
  const [goodFaith, setGoodFaith] = useState(false);
  const [accuracy, setAccuracy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof values) => (value: string) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const check = validateDmcaForm({ ...values, goodFaithStatement: goodFaith, accuracyStatement: accuracy });
    if (!check.ok) {
      setError(DMCA_FIELD_ERROR_MESSAGES[check.error as DmcaFieldError]);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/dmca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.value),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(SERVER_ERRORS[data.error ?? ""] ?? DMCA_FIELD_ERROR_MESSAGES[data.error as DmcaFieldError] ?? "Gönderilemedi. Lütfen tekrar dene.");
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
        Talebini aldık. Ekibimiz inceleyecek; gerekirse verdiğin e-posta adresinden sana ulaşacağız.
      </Callout>
    );
  }

  const field =
    "h-12 w-full rounded-control bg-muted/50 px-3.5 text-base font-normal ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";
  const area =
    "w-full resize-y rounded-control bg-muted/50 p-3 text-base font-normal ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Ad soyad
        <input value={values.complainantName} onChange={(e) => set("complainantName")(e.target.value)} autoComplete="name" className={`${field} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        E-posta
        <input type="email" value={values.complainantEmail} onChange={(e) => set("complainantEmail")(e.target.value)} autoComplete="email" inputMode="email" placeholder="ornek@eposta.com" className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Telif hakkı sahibi olduğun eser
        <textarea value={values.copyrightedWork} onChange={(e) => set("copyrightedWork")(e.target.value)} rows={3} className={`${area} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        İhlal edildiğini düşündüğün içeriğin adresi (bağlantı)
        <textarea value={values.infringingLocation} onChange={(e) => set("infringingLocation")(e.target.value)} rows={2} className={`${area} font-normal`} />
      </label>

      <div className="flex flex-col gap-2.5 rounded-surface bg-muted/25 p-3.5 ring-1 ring-foreground/8">
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" checked={goodFaith} onChange={(e) => setGoodFaith(e.target.checked)} className={CHECKBOX_CLASS} />
          <span className="leading-relaxed text-muted-foreground">
            Şikayet ettiğim kullanımın telif hakkı sahibi, temsilcisi ya da yasa tarafından yetkilendirilmiş olmadığına iyi
            niyetle inanıyorum.
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" checked={accuracy} onChange={(e) => setAccuracy(e.target.checked)} className={CHECKBOX_CLASS} />
          <span className="leading-relaxed text-muted-foreground">
            Bu bildirimdeki bilgilerin doğru olduğunu ve telif hakkı sahibi adına hareket etmeye yetkili olduğumu beyan
            ederim.
          </span>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Elektronik imza (adını yaz)
        <input value={values.signature} onChange={(e) => set("signature")(e.target.value)} className={`${field} font-normal`} />
      </label>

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
        {submitting ? "Gönderiliyor…" : "Talebi gönder"}
      </button>
    </form>
  );
}
