"use client";

import { useState } from "react";

interface PendingRequest {
  requesterId: string;
  username: string | null;
}

interface FollowRequestsProps {
  requests: PendingRequest[];
}

/** Ayarlar > Gizlilik: gizli hesaba gelen bekleyen takip istekleri. */
export function FollowRequests({ requests: initial }: FollowRequestsProps) {
  const [requests, setRequests] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function respond(username: string, accept: boolean) {
    setError(null);
    const previous = requests;
    setRequests((current) => current.filter((r) => r.username !== username));
    try {
      const response = await fetch(`/api/users/${username}/follow-request`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterUsername: username, accept }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setRequests(previous);
      setError("İşlem tamamlanamadı. Tekrar dene.");
    }
  }

  if (requests.length === 0) {
    return <p className="text-sm text-muted-foreground">Bekleyen takip isteğin yok.</p>;
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {requests.map((request) =>
          request.username ? (
            <li key={request.requesterId} className="flex items-center justify-between rounded-surface border border-border bg-card p-3">
              <span className="font-semibold">@{request.username}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void respond(request.username as string, true)}
                  className="h-9 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  Onayla
                </button>
                <button
                  type="button"
                  onClick={() => void respond(request.username as string, false)}
                  className="h-9 rounded-control bg-muted px-4 text-sm font-semibold"
                >
                  Reddet
                </button>
              </div>
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
}
