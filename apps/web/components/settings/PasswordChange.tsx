"use client";

import { useState, type FormEvent } from "react";
import { PASSWORD_ISSUE_MESSAGES, checkPasswordPolicy, estimatePasswordStrength } from "@serialanime/shared";
import { ActionButton, PasswordField, PasswordStrength } from "@/components/auth/fields";
import { authClient } from "@/lib/auth/auth-client";
import { describeAuthError } from "@/lib/auth/auth-errors";
import { usePwnedStatus } from "@/lib/auth/auth-hooks";

/** Şifre değiştirme: mevcut şifre + yeni şifre. Başarılı olursa bu cihaz dışındaki tüm oturumlar kapatılır. */
export function PasswordChange() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [currentError, setCurrentError] = useState<string | undefined>();
  const [newError, setNewError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const policyOk = checkPasswordPolicy(newPassword).ok;
  const pwned = usePwnedStatus(newPassword, policyOk);
  const strength = estimatePasswordStrength(newPassword);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setDone(false);
    setCurrentError(undefined);
    setNewError(undefined);

    if (currentPassword === "") {
      setCurrentError("Mevcut şifreni yaz.");
      return;
    }
    const policy = checkPasswordPolicy(newPassword);
    if (!policy.ok) {
      setNewError(PASSWORD_ISSUE_MESSAGES[policy.error]);
      return;
    }
    if (newPassword === currentPassword) {
      setNewError("Yeni şifre mevcut şifreden farklı olmalı.");
      return;
    }
    if (pwned === "pwned") {
      setNewError("Bu şifre veri sızıntılarında görülmüş. Başka bir şifre seç.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
      if (error) {
        if (error.code === "INVALID_PASSWORD") setCurrentError("Mevcut şifren yanlış.");
        else setNewError(describeAuthError(error));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setDone(true);
    } catch {
      setNewError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      <PasswordField
        label="Mevcut şifre"
        name="current-password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={setCurrentPassword}
        error={currentError}
      />
      <PasswordField
        label="Yeni şifre"
        name="new-password"
        autoComplete="new-password"
        enterKeyHint="go"
        value={newPassword}
        onChange={setNewPassword}
        error={newError}
        hint="En az 10 karakter."
      />
      <PasswordStrength score={strength} pwned={pwned} visible={newPassword.length > 0} />
      {done ? (
        <p role="status" className="text-sm text-success">
          Şifren güncellendi. Bu cihaz dışındaki tüm oturumlar kapatıldı.
        </p>
      ) : null}
      <div className="mt-2">
        <ActionButton disabled={submitting}>{submitting ? "Kaydediliyor…" : "Şifreyi değiştir"}</ActionButton>
      </div>
    </form>
  );
}
