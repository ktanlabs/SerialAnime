"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, Share2, Sparkles, Users, Gift } from "lucide-react";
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
    return <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Davet bağlantın hazırlanıyor" />;
  }
  if (state.status === "error") {
    return <Callout tone="danger">Davet bağlantın yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>;
  }

  const { data } = state;

  return (
    <div className="flex flex-col gap-3">
      <section className="relative overflow-hidden rounded-[calc(var(--radius-card)+4px)] border border-accent/25 bg-surface shadow-card">
        <div className="accent-gradient relative overflow-hidden px-4 pb-5 pt-5 text-accent-fg sm:px-6 sm:pb-6 sm:pt-6">
          <span className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full border border-white/20 bg-white/10" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-16 right-16 size-32 rounded-full border border-white/15" aria-hidden="true" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider backdrop-blur">
                <Sparkles className="size-3" aria-hidden="true" />
                Birlikte kazanın
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl">Arkadaşını getir,<br className="sm:hidden" /> ikiniz de kazanın</h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-accent-fg/85">
                Davet bağlantınla katılan her arkadaş için anında XP ve Sakura hesabına eklenir.
              </p>
            </div>
            <div className="rounded-2xl bg-white/15 px-3.5 py-2.5 text-center backdrop-blur">
              <p className="font-display text-2xl font-bold leading-none tabular-nums">{formatXp(data.invitedCount)}</p>
              <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-accent-fg/80">davet kabul edildi</p>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
            <p className="text-xs font-semibold text-muted-foreground">Kişisel davet bağlantın</p>
            <p className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[0.7rem] font-semibold text-accent">{data.code}</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg sm:text-sm">{data.link}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
              <button
                type="button"
                onClick={() => void copyLink(data.link)}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent/40 hover:bg-surface-2"
              >
                {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Kopyala"}
              </button>
              <button
                type="button"
                onClick={() => void share(data.link)}
                className="accent-gradient flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-accent-fg shadow-card transition-opacity hover:opacity-95"
              >
                <Share2 className="size-4" aria-hidden="true" />
                Paylaş
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm">
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
            <Gift className="size-4" />
          </span>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sen kazanırsın</p>
          <p className="mt-0.5 text-sm font-bold leading-snug text-mikan">
            {formatXp(INVITE_REWARD.inviterXp)} XP
            <span className="block text-xs font-semibold text-muted-foreground">+ {formatXp(INVITE_REWARD.inviterCredits)} Sakura · Davetçi rozeti</span>
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm">
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
            <Users className="size-4" />
          </span>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Arkadaşın kazanır</p>
          <p className="mt-0.5 text-sm font-bold leading-snug text-mikan">
            {formatXp(INVITE_REWARD.inviteeXp)} XP
            <span className="block text-xs font-semibold text-muted-foreground">+ {formatXp(INVITE_REWARD.inviteeCredits)} Sakura · Katıldığı anda</span>
          </p>
        </div>
      </div>
    </div>
  );
}
