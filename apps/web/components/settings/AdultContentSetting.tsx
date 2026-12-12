"use client";

import Link from "next/link";
import { useState } from "react";
import { ageBracketFromBirthDate } from "@serialanime/shared";
import { authClient } from "@/lib/auth/auth-client";
import { Switch } from "@/components/ui/Switch";

/**
 * 18+ içerik tercihi (Modül 18). Arayüz yalnızca kolaylıktır: asıl kısıtı sunucu uç noktası
 * (`/api/settings/adult-content`) ve `contentPolicy` uygular.
 */
export function AdultContentSetting() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isPending) {
    return <div className="h-16 animate-pulse rounded-surface bg-muted" role="status" aria-label="Yükleniyor" />;
  }

  if (!session) {
    return (
      <p className="text-sm text-muted-foreground">
        18+ içerik tercihini değiştirmek için{" "}
        <Link href="/giris" className="font-semibold text-primary">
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
      <p className="text-sm text-muted-foreground">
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
      <div className="flex min-h-12 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">18+ içerikleri göster</p>
          <p className="text-sm text-muted-foreground">Kapalıyken 18+ animeler katalogda, aramada ve önerilerde görünmez.</p>
        </div>
        <Switch checked={Boolean(adultContentEnabled)} onChange={(next) => void toggle(next)} disabled={saving} label="18+ içerik" />
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
