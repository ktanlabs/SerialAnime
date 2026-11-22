"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Gift, Link2, Share2, Users } from "lucide-react";
import { formatXp, INVITE_REWARD } from "@serialanime/shared";
import { Callout } from "@/components/ui/kit";
import { useToast } from "@/components/ui/toast";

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
 * Tek renk blok: başlık, katılım sayısı, kopyalanabilir bağlantı ve iki eylem.
 * Altında iki kazanç kutusu. Taşan içerik yok; uzun bağlantı kısaltılarak gösterilir.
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
        className="h-56 animate-pulse rounded-2xl bg-muted"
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

  return (
    <div className="flex flex-col gap-2.5">
      <section className="overflow-hidden rounded-2xl bg-primary p-4 text-primary-foreground sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-md bg-primary-foreground/15 px-2 py-1 text-[0.65rem] font-semibold">
              <Gift className="size-3" aria-hidden="true" />
              Davet programı
            </p>
            <h2 className="mt-2 text-[1.45rem] leading-[1.12] font-semibold tracking-[-0.03em] text-balance sm:text-[1.7rem]">
              Arkadaşını getir, ikiniz de kazanın
            </h2>
          </div>
          <div className="shrink-0 rounded-xl bg-primary-foreground/15 px-2.5 py-2 text-center">
            <p className="text-lg font-semibold leading-none tabular-nums">{data.invitedCount}</p>
            <p className="mt-1 text-[0.6rem] font-medium text-primary-foreground/80">katılım</p>
          </div>
        </div>

        <p className="mt-2 text-[0.83rem] leading-relaxed text-primary-foreground/85">
          Bağlantınla katılan her arkadaş için XP ve Sakura anında hesabına işlenir.
        </p>

        <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-primary-foreground/12 px-3 py-2.5">
          <Link2 className="size-4 shrink-0 opacity-80" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-mono text-[0.72rem]">{data.link}</span>
          <span className="shrink-0 rounded-md bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-[0.62rem] font-semibold">
            {data.code}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyLink(data.link)}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary-foreground text-sm font-semibold text-primary"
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
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary-foreground/15 text-sm font-semibold text-primary-foreground ring-1 ring-primary-foreground/25"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Paylaş
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10">
          <span
            className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground"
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
        <div className="flex flex-col gap-1.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10">
          <span
            className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground"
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
    </div>
  );
}
