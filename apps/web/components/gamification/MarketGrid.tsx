"use client";

import { useEffect, useState } from "react";
import { Award, Check, Frame, ShoppingBag, Sparkles } from "lucide-react";
import { MARKET_ITEM_KIND_LABELS, formatXp, type MarketItemDefinition, type MarketItemKind } from "@serialanime/shared";
import { Badge, Callout } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";

interface MarketItem extends MarketItemDefinition {
  owned: boolean;
  equipped: boolean;
}

const ERRORS: Record<string, string> = {
  already_owned: "Bu öğe zaten sende.",
  insufficient_credits: "Yeterli kredin yok.",
  not_found: "Bu öğe artık mevcut değil.",
  not_owned: "Önce satın almalısın.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Tekrar dene.";

const KIND_ICONS: Record<MarketItemKind, typeof Frame> = {
  avatar_frame: Frame,
  name_effect: Sparkles,
  profile_gradient: Award,
  badge_showcase_slot: Award,
};

function Preview({ item }: { item: MarketItemDefinition }) {
  if (item.kind === "profile_gradient") {
    return <span className="block h-20 w-full rounded-xl ring-1 ring-line" style={{ background: item.value }} aria-hidden="true" />;
  }
  const Icon = KIND_ICONS[item.kind] ?? Award;
  return (
    <span className="grid h-20 w-full place-items-center rounded-xl bg-surface-2 text-accent" aria-hidden="true">
      <Icon className="size-7" strokeWidth={1.6} />
    </span>
  );
}

export function MarketGrid() {
  const [items, setItems] = useState<MarketItem[] | null>(null);
  const [credits, setCredits] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/market", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ items: MarketItem[]; credits: number }>;
      })
      .then((data) => {
        setItems(data.items);
        setCredits(data.credits);
      })
      .catch(() => setError(GENERIC_ERROR));
  }, []);

  async function buy(item: MarketItem) {
    setBusyId(item.id);
    setError(null);
    try {
      const response = await fetch("/api/market/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = (await response.json().catch(() => ({}))) as { newBalance?: number; error?: string };
      if (!response.ok) {
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setCredits(data.newBalance ?? credits - item.priceCredits);
      setItems((current) => current?.map((it) => (it.id === item.id ? { ...it, owned: true } : it)) ?? current);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  async function equip(item: MarketItem, equipping: boolean) {
    setBusyId(item.id);
    setError(null);
    try {
      const response = await fetch("/api/market/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(equipping ? { itemId: item.id } : { itemId: null, kind: item.kind }),
      });
      if (!response.ok) throw new Error();
      setItems(
        (current) =>
          current?.map((it) =>
            it.kind === item.kind ? { ...it, equipped: it.id === item.id ? equipping : false } : it,
          ) ?? current,
      );
    } catch {
      setError("Kaydedilemedi. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) {
    return <Callout tone="danger">{error}</Callout>;
  }
  if (!items) {
    return <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface-2" role="status" aria-label="Market yükleniyor" />;
  }

  const groups = Array.from(new Set(items.map((item) => item.kind))) as MarketItemKind[];
  const ownedCount = items.filter((item) => item.owned).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
          <ShoppingBag className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Bakiyen</p>
          <p className="font-display text-2xl font-bold leading-tight tabular-nums">
            {formatXp(credits)} <span className="text-base font-semibold text-muted">kredi</span>
          </p>
        </div>
        <Badge tone="accent" className="sm:ml-auto">{ownedCount} öğe sahibi</Badge>
      </div>

      {error ? (
        <Callout tone="danger">{error}</Callout>
      ) : null}

      {groups.map((kind) => {
        const groupItems = items.filter((item) => item.kind === kind);
        const Icon = KIND_ICONS[kind] ?? Award;
        return (
          <section key={kind} aria-label={MARKET_ITEM_KIND_LABELS[kind]} className="flex flex-col gap-2.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold tracking-tight">
              <Icon className="size-4 text-accent" aria-hidden="true" />
              {MARKET_ITEM_KIND_LABELS[kind]}
              <span className="text-xs font-semibold text-muted">({groupItems.length})</span>
            </h2>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {groupItems.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "flex flex-col gap-2.5 rounded-[var(--radius-card)] border bg-surface p-3 shadow-sm transition-colors",
                    item.equipped ? "border-accent/60 ring-1 ring-accent/30" : "border-line hover:border-line-strong",
                  )}
                >
                  <Preview item={item} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-snug">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted">{item.description}</p>
                  </div>

                  {item.owned ? (
                    <button
                      type="button"
                      onClick={() => void equip(item, !item.equipped)}
                      disabled={busyId === item.id}
                      className={cn(
                        "mt-auto flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-60",
                        item.equipped ? "bg-accent text-accent-fg" : "border border-line bg-surface-2 text-fg hover:border-line-strong",
                      )}
                    >
                      {item.equipped ? (
                        <>
                          <Check className="size-4" aria-hidden="true" /> Kullanılıyor
                        </>
                      ) : (
                        "Kullan"
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void buy(item)}
                      disabled={busyId === item.id || credits < item.priceCredits}
                      className="mt-auto flex h-9 items-center justify-center gap-1.5 rounded-full bg-mikan text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                    >
                      {busyId === item.id ? "…" : `${formatXp(item.priceCredits)} Kredi`}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
