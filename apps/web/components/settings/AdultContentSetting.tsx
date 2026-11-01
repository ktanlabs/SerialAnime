"use client";

import Link from "next/link";
import { useState } from "react";
import { ageBracketFromBirthDate } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";

/**
 * 18+ içerik tercihi (Modül 18). Arayüz yalnızca kolaylıktır: asıl kısıtı sunucu uç noktası
 * (`/api/settings/adult-content`) ve `contentPolicy` uygular.
 */
export function AdultContentSetting() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isPending) {
    return <div className="h-16 animate-pulse rounded-xl bg-surface-2" role="status" aria-label="Yükleniyor" />;
  }

  if (!session) {
    return (
      <p className="text-sm text-muted">
        18+ içerik tercihini değiştirmek için{" "}
        <Link href="/giris" className="font-semibold text-accent">
          giriş yap
        </Link>
        . Giriş yapmamış ziyaretçilere 18+ içerik gösterilmez.
      </p>
    );
  }

  const { birthDate, adultContentEnabled } = session.user as { birthDate?: string; adultContentEnabled?: boolean };
  const isAdult = birthDate ? ageBracketFromBirthDate(birthDate) === "adult" : false;

  if (!isAdult) {
    return (
      <p className="text-sm text-muted">
        18 yaşından küçük hesaplarda 18+ içerikler her zaman kapalıdır ve açılamaz.
      </p>
    );
  }

  async function toggle(next: boolean) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/settings/adult-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (!response.ok) {
        setError("Ayar kaydedilemedi. Lütfen tekrar dene.");
        return;
      }
      await refetch();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          checked={Boolean(adultContentEnabled)}
          disabled={saving}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-0.5 size-6 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">18+ içerikleri göster</span>
          <span className="block text-sm text-muted">
            Kapalıyken 18+ animeler katalogda, aramada ve önerilerde görünmez.
          </span>
        </span>
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
