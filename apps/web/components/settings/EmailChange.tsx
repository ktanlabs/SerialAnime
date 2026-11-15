"use client";

import { useState, type FormEvent } from "react";
import { EMAIL_ERROR_MESSAGES, validateEmail } from "@serialanime/shared";
import { ActionButton, TextField } from "@/components/auth/fields";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError } from "@/lib/auth/auth-errors";

/**
 * E-posta değiştirme (iki aşamalı): önce MEVCUT adrese onay bağlantısı gider, onaylanınca YENİ adrese doğrulama gider;
 * adres, yeni adres doğrulanınca değişir. Hesap ele geçirilse bile saldırgan e-postayı tek başına değiştiremez.
 */
export function EmailChange() {
  const { data: session } = authClient.useSession();
  const currentEmail = session?.user?.email ?? null;

  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(undefined);
    setSentTo(null);

    const parsed = validateEmail(newEmail);
    if (!parsed.ok) {
      setError(EMAIL_ERROR_MESSAGES[parsed.error]);
      return;
    }
    if (currentEmail && parsed.value === currentEmail.toLowerCase()) {
      setError("Bu zaten şu anki e-posta adresin.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: authError } = await authClient.changeEmail({ newEmail: parsed.value, callbackURL: "/ayarlar" });
      if (authError) {
        setError(describeAuthError(authError));
        return;
      }
      setNewEmail("");
      setSentTo(currentEmail ?? "mevcut e-posta adresine");
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      {currentEmail ? (
        <p className="text-sm text-muted-foreground">
          Şu anki adres: <span className="font-semibold text-foreground">{currentEmail}</span>
        </p>
      ) : null}
      <TextField
        label="Yeni e-posta adresi"
        name="new-email"
        type="email"
        autoComplete="email"
        inputMode="email"
        enterKeyHint="go"
        value={newEmail}
        onChange={setNewEmail}
        error={error}
      />
      {sentTo ? (
        <p role="status" className="text-sm text-success">
          Onay bağlantısı {sentTo === "mevcut e-posta adresine" ? sentTo : `${sentTo} adresine`} gönderildi. Onayladıktan sonra yeni adrese bir doğrulama e-postası
          gelecek; adres onu doğrulayınca değişir.
        </p>
      ) : null}
      <div className="mt-2">
        <ActionButton disabled={submitting}>{submitting ? "Gönderiliyor…" : "E-postayı değiştir"}</ActionButton>
      </div>
    </form>
  );
}
