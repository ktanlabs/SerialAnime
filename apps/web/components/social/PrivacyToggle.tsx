"use client";

import { useState } from "react";
import { FollowRequests } from "@/components/social/FollowRequests";
import { Switch } from "@/components/ui/Switch";

interface PrivacyToggleProps {
  initialIsPrivate: boolean;
  initialPending: Array<{ requesterId: string; username: string | null }>;
}

/** Gizli hesap anahtarı. Kapatmak bekleyen tüm istekleri sunucuda otomatik onaylar (bkz. API route notu). */
export function PrivacyToggle({ initialIsPrivate, initialPending }: PrivacyToggleProps) {
  const [isPrivate, setIsPrivate] = useState(initialIsPrivate);
  const [pending, setPending] = useState(initialPending);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setSaving(true);
    setError(null);
    const previous = isPrivate;
    setIsPrivate(next);
    try {
      const response = await fetch("/api/settings/privacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPrivate: next }),
      });
      if (!response.ok) throw new Error();
      if (!next) setPending([]);
    } catch {
      setIsPrivate(previous);
      setError("Ayar kaydedilemedi. Tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex min-h-12 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">Hesabımı gizle</p>
          <p className="text-sm text-muted-foreground">
            Gizliyken gönderilerini yalnızca onayladığın takipçiler görür; seni takip etmeyenler önce istek göndermeli.
          </p>
        </div>
        <Switch checked={isPrivate} onChange={(next) => void toggle(next)} disabled={saving} label="Hesabımı gizle" />
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {isPrivate ? (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="mb-2 text-sm font-semibold">Bekleyen takip istekleri</h3>
          <FollowRequests requests={pending} />
        </div>
      ) : null}
    </div>
  );
}
