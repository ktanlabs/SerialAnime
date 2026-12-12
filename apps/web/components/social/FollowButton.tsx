"use client";

import { useState } from "react";
import type { FollowState } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

interface FollowButtonProps {
  username: string;
  initialState: FollowState;
}

const ERRORS: Record<string, string> = {
  blocked: "Bu işlem yapılamıyor.",
  unauthorized: "Bunun için giriş yapmalısın.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Tekrar dene.";

/** Takip et / İstek gönderildi / Takip ediliyor. Sunucu kararı esastır; buton yalnızca isteği tetikler. */
export function FollowButton({ username, initialState }: FollowButtonProps) {
  const [state, setState] = useState<FollowState>(initialState);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state === "self") return null;

  async function act() {
    setBusy(true);
    setError(null);
    try {
      const following = state === "following" || state === "requested";
      const response = await fetch(`/api/users/${username}/follow`, { method: following ? "DELETE" : "POST" });
      const data = (await response.json().catch(() => ({}))) as { state?: FollowState; error?: string };
      if (!response.ok) {
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setState(data.state ?? "not_following");
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  const label = state === "following" ? "Takip ediliyor" : state === "requested" ? "İstek gönderildi" : "Takip et";

  return (
    <div>
      <button
        type="button"
        onClick={() => void act()}
        disabled={busy}
        className={cn(
          "h-9 rounded-control px-4 text-[0.8125rem] font-semibold transition-colors disabled:opacity-60",
          state === "not_following"
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : "border border-border bg-secondary text-foreground hover:bg-accent",
        )}
      >
        {label}
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
