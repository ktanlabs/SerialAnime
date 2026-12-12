"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Gift, Link2, Share2, Users } from "lucide-react";
import { formatXp, INVITE_REWARD } from "@serialanime/shared";
import { Callout } from "@/components/ui/kit";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";

const MILESTONES = [1, 3, 5, 10] as const;

interface InviteData {
  code: string;
  link: string;
  invitedCount: number;
}

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: InviteData };

/**
 * Davet kartı — mobil önce.
 *
 * Tek yüzey: başlık, katılım sayısı, kopyalanabilir bağlantı ve iki eylem. Altında
 * iki kazanç bloğu aynı yüzeyde ayrılır. Uzun bağlantı kısaltılarak gösterilir.
 */
export function InviteCard() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [copied, setCopied] = useState(false);
  const toast = useToast();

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
      // Pano izni yok: bağlantı ekranda seçilebilir durumda, sessizce geçme — söyle.
      toast.show({
        tone: "danger",
        title: "Bağlantı kopyalanamadı",
        description: "Adresi seçip elle kopyalayabilirsin.",
      });
    }
  }

  async function share(link: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title: "SerialAnime'ye katıl", url: link });
        return;
      } catch {
        // Paylaşım iptal edildi: panoya kopyalamaya düş.
      }
    }
    void copyLink(link);
  }

  if (state.status === "loading") {
    return (
      <div
        className="h-56 animate-pulse rounded-surface bg-muted/40"
        role="status"
        aria-label="Davet bağlantın hazırlanıyor"
      />
    );
  }
  if (state.status === "error") {
    return (
      <Callout tone="danger">Davet bağlantın yüklenemedi. Sayfayı yenileyip tekrar dene.</Callout>
    );
  }

  const { data } = state;
  const nextTarget = MILESTONES.find((milestone) => milestone > data.invitedCount) ?? null;
  const milestonePercent = nextTarget
    ? Math.min(100, Math.round((data.invitedCount / nextTarget) * 100))
    : 100;

  return (
    <div className="flex flex-col gap-2.5">
      <section className="overflow-hidden rounded-surface bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker flex items-center gap-1.5">
              <Gift className="size-3.5 text-primary" aria-hidden="true" />
              Davet programı
            </p>
            <h2 className="mt-1.5 text-[1.45rem] leading-[1.12] font-semibold tracking-[-0.03em] text-balance sm:text-[1.7rem]">
              Arkadaşını getir, ikiniz de kazanın
            </h2>
          </div>
          <div className="shrink-0 rounded-surface bg-primary/10 px-2.5 py-2 text-center text-primary ring-1 ring-primary/20">
            <p className="text-lg font-semibold leading-none tabular-nums">{data.invitedCount}</p>
            <p className="mt-1 text-[0.6rem] font-medium text-muted-foreground">katılım</p>
          </div>
        </div>

        <p className="mt-2.5 text-[0.85rem] leading-relaxed text-muted-foreground">
          Bağlantınla katılan her arkadaş için XP ve Sakura anında hesabına işlenir.
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-surface bg-muted/50 px-3 py-2.5 ring-1 ring-foreground/10">
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-mono text-[0.72rem] text-foreground/90">{data.link}</span>
          <span className="shrink-0 rounded-md bg-background px-1.5 py-0.5 font-mono text-[0.62rem] font-semibold text-muted-foreground ring-1 ring-foreground/10">
            {data.code}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyLink(data.link)}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-control bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
          <button
            type="button"
            onClick={() => void share(data.link)}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-control bg-muted/50 text-sm font-semibold text-foreground ring-1 ring-foreground/10 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Paylaş
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-surface bg-border/60 ring-1 ring-foreground/8">
        <div className="flex flex-col gap-1.5 bg-card p-3.5">
          <span
            className="grid size-8 place-items-center rounded-control bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Gift className="size-4" />
          </span>
          <p className="text-[0.68rem] font-medium text-muted-foreground">Sen kazanırsın</p>
          <p className="text-[0.92rem] font-semibold leading-snug">
            {formatXp(INVITE_REWARD.inviterXp)} XP
            <span className="block text-[0.7rem] font-medium text-muted-foreground">
              + {formatXp(INVITE_REWARD.inviterCredits)} Sakura
            </span>
          </p>
        </div>
        <div className="flex flex-col gap-1.5 bg-card p-3.5">
          <span
            className="grid size-8 place-items-center rounded-control bg-muted text-muted-foreground"
            aria-hidden="true"
          >
            <Users className="size-4" />
          </span>
          <p className="text-[0.68rem] font-medium text-muted-foreground">Arkadaşın kazanır</p>
          <p className="text-[0.92rem] font-semibold leading-snug">
            {formatXp(INVITE_REWARD.inviteeXp)} XP
            <span className="block text-[0.7rem] font-medium text-muted-foreground">
              + {formatXp(INVITE_REWARD.inviteeCredits)} Sakura
            </span>
          </p>
        </div>
      </div>

      <section
        aria-labelledby="katilim-yolculugu"
        className="rounded-surface bg-muted/20 p-4 ring-1 ring-foreground/8"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <h2 id="katilim-yolculugu" className="text-sm font-semibold">
            Katılım yolculuğu
          </h2>
          <p className="text-[0.7rem] font-semibold tabular-nums text-muted-foreground">
            {data.invitedCount} katılım
          </p>
        </div>

        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Sıradaki katılım eşiğine ilerleme"
          aria-valuenow={milestonePercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${milestonePercent}%` }}
          />
        </div>

        <ol className="mt-3 flex items-center justify-between gap-1">
          {MILESTONES.map((milestone) => {
            const reached = data.invitedCount >= milestone;
            return (
              <li key={milestone} className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-[0.72rem] font-bold tabular-nums ring-1",
                    reached
                      ? "bg-success text-white ring-success/30"
                      : "bg-card text-muted-foreground ring-foreground/10",
                  )}
                  aria-hidden="true"
                >
                  {reached ? <Check className="size-3.5" /> : milestone}
                </span>
                <span className="text-[0.62rem] font-semibold tabular-nums text-muted-foreground">
                  {milestone} davet
                </span>
              </li>
            );
          })}
        </ol>

        <p className="mt-2.5 text-[0.72rem] leading-relaxed text-muted-foreground">
          {nextTarget
            ? `Sıradaki eşik ${nextTarget} katılım — ${nextTarget - data.invitedCount} davet kaldı.`
            : "Tüm eşikleri geçtin; yeni davetler kazanç üretmeye devam ediyor."}
        </p>
      </section>
    </div>
  );
}
