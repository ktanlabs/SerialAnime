"use client";

import { useState } from "react";
import { FollowRequests } from "@/components/social/FollowRequests";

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
      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          checked={isPrivate}
          disabled={saving}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-0.5 size-6 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">Hesabımı gizle</span>
          <span className="block text-sm text-muted">
            Gizliyken gönderilerini yalnızca onayladığın takipçiler görür; seni takip etmeyenler önce istek göndermeli.
          </span>
        </span>
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {isPrivate ? (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="mb-2 text-sm font-semibold">Bekleyen takip istekleri</h3>
          <FollowRequests requests={pending} />
        </div>
      ) : null}
    </div>
  );
}
