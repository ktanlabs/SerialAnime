"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/Switch";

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
      <div className="flex min-h-12 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">Wrapped&apos;ımı herkese açık yap</p>
          <p className="text-sm text-muted-foreground">Açıkken aylık özetin profilinde görünür.</p>
        </div>
        <Switch checked={isPublic} onChange={(next) => void toggle(next)} label="Wrapped görünürlüğü" />
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
