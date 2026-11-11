"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, Share2, Users } from "lucide-react";
import { formatXp, INVITE_REWARD } from "@serialanime/shared";
import { Callout } from "@/components/ui/kit";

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
    return <div className="h-48 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Davet bağlantın hazırlanıyor" />;
  }
  if (state.status === "error") {
    return <Callout tone="danger">Davet bağlantın yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  const { data } = state;

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
        <div className="border-b border-line bg-accent-soft/60 px-4 py-4 sm:px-5">
          <p className="eyebrow">Davet bağlantın</p>
          <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold">
            <Link2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">{data.link}</span>
          </p>
          <p className="mt-1.5 text-xs text-muted">
            Kod: <span className="font-mono font-semibold text-fg">{data.code}</span>
          </p>
        </div>
        <div className="flex gap-2 p-3 sm:p-4">
          <button
            type="button"
            onClick={() => void copyLink(data.link)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface-2 text-sm font-semibold transition-colors hover:border-line-strong"
          >
            {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
          <button
            type="button"
            onClick={() => void share(data.link)}
            className="accent-gradient flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold text-accent-fg shadow-card transition-opacity hover:opacity-95"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Paylaş
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
          <Users className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{data.invitedCount} kişi katıldı</p>
          <p className="text-xs text-muted">Bağlantınla katılan her arkadaşın için ödül kazanırsın.</p>
        </div>
      </div>

      <dl className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Sen</dt>
          <dd className="mt-1 text-sm font-semibold text-mikan">
            {formatXp(INVITE_REWARD.inviterXp)} XP + {formatXp(INVITE_REWARD.inviterCredits)} kredi
          </dd>
          <dd className="text-xs text-muted">+ Davetçi rozeti</dd>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Arkadaşın</dt>
          <dd className="mt-1 text-sm font-semibold text-mikan">
            {formatXp(INVITE_REWARD.inviteeXp)} XP + {formatXp(INVITE_REWARD.inviteeCredits)} kredi
          </dd>
          <dd className="text-xs text-muted">Katıldığı anda hesabına işlenir</dd>
        </div>
      </dl>
    </div>
  );
}
