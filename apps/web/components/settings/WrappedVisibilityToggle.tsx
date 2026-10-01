"use client";

import { useState } from "react";

export function WrappedVisibilityToggle({ initialPublic }: { initialPublic: boolean }) {
  const [isPublic, setIsPublic] = useState(initialPublic);
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setIsPublic(next);
    setError(null);
    try {
      const response = await fetch("/api/settings/wrapped-visibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public: next }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setIsPublic(!next);
      setError("Kaydedilemedi. Tekrar dene.");
    }
  }

  return (
    <div>
      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-0.5 size-6 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">Wrapped&apos;ımı herkese açık yap</span>
          <span className="block text-sm text-muted">Açıkken aylık özetin profilinde görünür.</span>
        </span>
      </label>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
