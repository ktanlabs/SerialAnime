"use client";

import { useState } from "react";
import { MailCheck, Send } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { authClient } from "@/lib/auth/auth-client";

/** E-posta adresi doğrulanmamış oturumlarda gösterilen hatırlatma. */
export function EmailVerificationGate({ email }: { email: string | null }) {
  const [open, setOpen] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function resend() {
    if (!email) return;
    setState("sending");
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/giris?dogrulandi=1",
      });
      setState(error ? "error" : "sent");
    } catch {
      setState("error");
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title="E-postanı doğrula"
      contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-w-md flex-col gap-4 rounded-t-sheet border border-border bg-card p-6 text-foreground shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-primary" aria-hidden="true">
          <MailCheck className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold">E-posta adresini doğrula</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {email ? <span className="font-semibold text-foreground">{email}</span> : "Kayıtlı adresin"} henüz doğrulanmadı.
            Doğrulama, hesabını ve bildirimlerini güvende tutar.
          </p>
        </div>
      </div>

      {state === "sent" ? (
        <p role="status" className="rounded-surface bg-success/10 p-3 text-sm text-success">
          Doğrulama bağlantısını tekrar gönderdik. Gelen kutunu ve spam klasörünü kontrol et.
        </p>
      ) : null}
      {state === "error" ? (
        <p role="alert" className="rounded-surface bg-destructive/10 p-3 text-sm text-destructive">
          Bağlantı gönderilemedi. Biraz sonra tekrar dene.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={!email || state === "sending"}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden="true" />
          {state === "sending" ? "Gönderiliyor…" : "Doğrulama bağlantısı gönder"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-11 flex-1 rounded-control border border-border bg-muted px-4 text-sm font-semibold text-foreground"
        >
          Daha sonra
        </button>
      </div>
      <p className="text-center text-xs text-muted-foreground">Doğrulamadan da göz atabilirsin; bazı özellikler kısıtlı kalır.</p>
    </Sheet>
  );
}
