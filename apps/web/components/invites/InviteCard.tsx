"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share2, Users } from "lucide-react";
import { formatXp, INVITE_REWARD } from "@serialanime/shared";

interface InviteData {
  code: string;
  link: string;
  invitedCount: number;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; data: InviteData };

export function InviteCard() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/invites", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<InviteData>;
      })
      .then((data) => setState({ status: "ready", data }))
      .catch(() => setState({ status: "error" }));
  }, []);

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano izni yoksa sessizce yok sayılır; bağlantı zaten ekranda seçilebilir.
    }
  }

  async function share(link: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title: "SerialAnime'ye katıl", url: link });
        return;
      } catch {
        // Kullanıcı paylaşımı iptal etmiş olabilir; panoya kopyalamaya düş.
      }
    }
    void copyLink(link);
  }

  if (state.status === "loading") {
    return <div className="h-48 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Davet bağlantın hazırlanıyor" />;
  }
  if (state.status === "error") {
    return <p className="text-sm text-danger">Davet bağlantın yüklenemedi. Sayfayı yenileyip tekrar dene.</p>;
  }

  const { data } = state;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card border border-line bg-surface p-5">
        <p className="text-sm text-muted">Davet bağlantın</p>
        <p className="mt-1 truncate font-mono text-sm">{data.link}</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => void copyLink(data.link)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 text-sm font-semibold"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
          <button
            type="button"
            onClick={() => void share(data.link)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-accent-fg"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Paylaş
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-4">
        <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent">
          <Users className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-semibold">{data.invitedCount} kişi katıldı</p>
          <p className="text-xs text-muted">Bağlantınla katılan her arkadaşın için ödül kazanırsın.</p>
        </div>
      </div>

      <div className="rounded-card border border-dashed border-line p-4 text-sm text-muted">
        <p>
          Sen: <span className="font-semibold text-mikan">{formatXp(INVITE_REWARD.inviterXp)} XP</span> +{" "}
          <span className="font-semibold text-mikan">{formatXp(INVITE_REWARD.inviterCredits)} Kredi</span> + Davetçi rozeti
        </p>
        <p className="mt-1">
          Arkadaşın: <span className="font-semibold text-mikan">{formatXp(INVITE_REWARD.inviteeXp)} XP</span> +{" "}
          <span className="font-semibold text-mikan">{formatXp(INVITE_REWARD.inviteeCredits)} Kredi</span>
        </p>
      </div>
    </div>
  );
}
