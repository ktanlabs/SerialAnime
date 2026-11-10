"use client";

import { useEffect, useState } from "react";
import { Award, Check, Frame, ShoppingBag, Sparkles } from "lucide-react";
import { MARKET_ITEM_KIND_LABELS, formatXp, type MarketItemDefinition, type MarketItemKind } from "@serialanime/shared";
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

function Preview({ item }: { item: MarketItemDefinition }) {
  if (item.kind === "profile_gradient") {
    return <span className="block h-16 w-full rounded-xl" style={{ background: item.value }} aria-hidden="true" />;
  }
  const Icon = item.kind === "avatar_frame" ? Frame : item.kind === "name_effect" ? Sparkles : Award;
  return (
    <span className="grid h-16 w-full place-items-center rounded-xl bg-surface-2 text-muted" aria-hidden="true">
      <Icon className="size-6" strokeWidth={1.75} />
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
    return <p className="text-sm text-danger">{error}</p>;
  }
  if (!items) {
    return <div className="h-40 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Market yükleniyor" />;
  }

  const groups = Array.from(new Set(items.map((item) => item.kind))) as MarketItemKind[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 rounded-card border border-line bg-surface p-4">
        <ShoppingBag className="size-5 text-mikan" aria-hidden="true" />
        <span className="font-semibold">Bakiyen:</span>
        <span className="font-semibold text-mikan">{formatXp(credits)} Kredi</span>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {groups.map((kind) => (
        <section key={kind} aria-label={MARKET_ITEM_KIND_LABELS[kind]}>
          <h2 className="mb-2 text-sm font-semibold text-muted">{MARKET_ITEM_KIND_LABELS[kind]}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items
              .filter((item) => item.kind === kind)
              .map((item) => (
                <li key={item.id} className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3">
                  <Preview item={item} />
                  <div>
                    <p className="font-semibold leading-snug">{item.title}</p>
                    <p className="text-xs text-muted">{item.description}</p>
                  </div>

                  {item.owned ? (
                    <button
                      type="button"
                      onClick={() => void equip(item, !item.equipped)}
                      disabled={busyId === item.id}
                      className={cn(
                        "mt-auto flex h-9 items-center justify-center gap-1 rounded-full text-sm font-semibold disabled:opacity-60",
                        item.equipped ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg",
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
                      className="mt-auto flex h-9 items-center justify-center rounded-full bg-mikan text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busyId === item.id ? "…" : `${formatXp(item.priceCredits)} Kredi`}
                    </button>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
