"use client";

import { useState } from "react";

interface PlayerPreferencesProps {
  initialAutoSkipIntro: boolean;
  initialAutoplayNextEpisode: boolean;
}

/** Oynatıcı tercihleri. Gerçek oynatıcı bağlanana kadar (Faz 9) bu ayarlar yalnızca kaydedilir. */
export function PlayerPreferences({ initialAutoSkipIntro, initialAutoplayNextEpisode }: PlayerPreferencesProps) {
  const [autoSkipIntro, setAutoSkipIntro] = useState(initialAutoSkipIntro);
  const [autoplayNextEpisode, setAutoplayNextEpisode] = useState(initialAutoplayNextEpisode);
  const [error, setError] = useState<string | null>(null);

  async function save(patch: { autoSkipIntro?: boolean; autoplayNextEpisode?: boolean }) {
    setError(null);
    try {
      const response = await fetch("/api/settings/player", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) throw new Error();
    } catch {
      if ("autoSkipIntro" in patch) setAutoSkipIntro(!patch.autoSkipIntro);
      if ("autoplayNextEpisode" in patch) setAutoplayNextEpisode(!patch.autoplayNextEpisode);
      setError("Kaydedilemedi. Tekrar dene.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          checked={autoSkipIntro}
          onChange={(event) => {
            setAutoSkipIntro(event.target.checked);
            void save({ autoSkipIntro: event.target.checked });
          }}
          className="mt-0.5 size-6 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">Girişi otomatik atla</span>
          <span className="block text-sm text-muted">Bölüm başındaki intro otomatik atlanır.</span>
        </span>
      </label>

      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          checked={autoplayNextEpisode}
          onChange={(event) => {
            setAutoplayNextEpisode(event.target.checked);
            void save({ autoplayNextEpisode: event.target.checked });
          }}
          className="mt-0.5 size-6 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">Sonraki bölümü otomatik oynat</span>
          <span className="block text-sm text-muted">Bölüm bitince bir sonraki otomatik başlar.</span>
        </span>
      </label>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
