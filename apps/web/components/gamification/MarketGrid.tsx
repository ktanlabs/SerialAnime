"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { Check, Frame, ImageIcon, Loader2, PanelTop, ShoppingBag, Sparkles, Store, X } from "lucide-react";
import { MARKET_ITEM_KIND_LABELS, formatXp, type MarketItemDefinition, type MarketItemKind } from "@serialanime/shared";
import { Badge, Callout } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";
import { bannerClass, frameClass, nameEffectClass } from "@/lib/profile/styles";

interface MarketItem extends MarketItemDefinition {
  owned: boolean;
  equipped: boolean;
}

const ERRORS: Record<string, string> = {
  already_owned: "Bu öğe zaten sende.",
  insufficient_credits: "Yeterli Sakura'n yok. Görevlerden kazanabilirsin.",
  not_found: "Bu öğe artık mevcut değil.",
  not_owned: "Önce satın almalısın.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Tekrar dene.";

const KIND_ICONS: Record<MarketItemKind, typeof Frame> = {
  avatar_frame: Frame,
  profile_banner: PanelTop,
  name_effect: Sparkles,
  profile_gradient: Store,
  avatar: ImageIcon,
  badge_showcase_slot: Check,
};

/** Kart içi görsel önizleme: her öğe türü kendi gerçek görünümüyle gösterilir. */
function Preview({ item, avatarImage, initial }: { item: MarketItemDefinition; avatarImage?: string | null; initial: string }) {
  if (item.kind === "profile_banner") {
    return (
      <div className={cn("h-24 w-full overflow-hidden rounded-xl", bannerClass(item.value))} aria-hidden="true">
        <span className="ml-3 mt-10 block size-12 rounded-full border-2 border-white/60 bg-surface/50" />
      </div>
    );
  }

  if (item.kind === "avatar") {
    return (
      <div className="grid h-24 w-full place-items-center rounded-xl bg-surface-2" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- sabit boyutlu küçük önizleme */}
        <img src={item.value} alt="" className="size-16 rounded-full object-cover ring-2 ring-line" />
      </div>
    );
  }

  if (item.kind === "profile_gradient") {
    return (
      <div className="h-24 w-full overflow-hidden rounded-xl" style={{ background: item.value }} aria-hidden="true">
        <div className="-mt-4 ml-3 size-12 rounded-full border-2 border-surface/80 bg-surface/40" />
      </div>
    );
  }

  if (item.kind === "avatar_frame") {
    return (
      <div className="grid h-24 w-full place-items-center rounded-xl bg-surface-2" aria-hidden="true">
        <span className={cn("grid size-16 place-items-center overflow-hidden rounded-full bg-surface ring-1 ring-line", frameClass(item.value))}>
          {avatarImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- küçük önizleme görseli
            <img src={avatarImage} alt="" className="size-full object-cover" />
          ) : (
            <span className="accent-gradient grid size-full place-items-center font-display text-lg text-accent-fg">{initial}</span>
          )}
        </span>
      </div>
    );
  }

  if (item.kind === "name_effect") {
    return (
      <div className="grid h-24 w-full place-items-center rounded-xl bg-surface-2 px-3" aria-hidden="true">
        <span className={cn("max-w-full truncate font-display text-lg font-bold", nameEffectClass(item.value))}>
          {initial}senin adın
        </span>
      </div>
    );
  }

  const Icon = KIND_ICONS[item.kind] ?? Store;
  return (
    <div className="grid h-24 w-full place-items-center rounded-xl bg-surface-2 text-accent" aria-hidden="true">
      <Icon className="size-7" strokeWidth={1.7} />
    </div>
  );
}

interface MarketGridProps {
  avatarImage?: string | null;
  displayName?: string;
}

export function MarketGrid({ avatarImage, displayName }: MarketGridProps) {
  const [items, setItems] = useState<MarketItem[] | null>(null);
  const [credits, setCredits] = useState(0);
  const [filter, setFilter] = useState<"all" | MarketItemKind>("all");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<MarketItem | null>(null);

  const initial = (displayName?.trim().charAt(0) || "S").toLocaleUpperCase("tr");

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

  const equippedByKind = useMemo(() => {
    const map: Partial<Record<MarketItemKind, MarketItem>> = {};
    for (const item of items ?? []) if (item.equipped) map[item.kind] = item;
    return map;
  }, [items]);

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
      setItems((current) => current?.map((entry) => (entry.id === item.id ? { ...entry, owned: true } : entry)) ?? current);
      setPending(null);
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
          current?.map((entry) =>
            entry.kind === item.kind ? { ...entry, equipped: entry.id === item.id ? equipping : false } : entry,
          ) ?? current,
      );
    } catch {
      setError("Kaydedilemedi. Tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <Callout tone="danger">{error}</Callout>;
  if (!items) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Market yükleniyor">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-56 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
        ))}
      </div>
    );
  }

  const kinds = Array.from(new Set(items.map((item) => item.kind))) as MarketItemKind[];
  const ownedCount = items.filter((item) => item.owned).length;
  const visible = filter === "all" ? items : items.filter((item) => item.kind === filter);
  const cover = equippedByKind.profile_gradient;
  const frame = equippedByKind.avatar_frame;
  const nameEffect = equippedByKind.name_effect;

  return (
    <div className="flex flex-col gap-5">
      {/* Bakiye ve canlı vitrin önizlemesi */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
              <ShoppingBag className="size-5" />
            </span>
            <div>
              <p className="eyebrow">Sakura bakiyen</p>
              <p className="font-display text-2xl font-bold leading-tight tabular-nums">
                {formatXp(credits)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{ownedCount} öğe sahibi</Badge>
            <Link href="/gorevler" className="text-sm font-semibold text-accent hover:underline">
              Sakura kazan
            </Link>
          </div>
        </div>

        <div
          className="overflow-hidden rounded-[var(--radius-card)] border border-line shadow-sm"
          style={cover ? { background: cover.value } : undefined}
          aria-label="Kuşandığın görünüm"
        >
          <div className={cn("flex h-full items-center gap-3 px-4 py-4 sm:px-5", !cover && "accent-gradient")}>
            <span
              className={cn(
                "grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/40 bg-surface/20 font-display text-lg font-bold text-white",
                frame ? frameClass(frame.value) : undefined,
              )}
            >
              {avatarImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- küçük önizleme görseli
                <img src={avatarImage} alt="" className="size-full object-cover" />
              ) : (
                initial
              )}
            </span>
            <div className="min-w-0 flex-1 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Vitrinin</p>
              <p className={cn("truncate font-display text-lg font-bold", nameEffect ? nameEffectClass(nameEffect.value) : "text-white")}>
                {displayName || "Sen"}
              </p>
              <p className="mt-0.5 truncate text-xs text-white/80">
                {[frame?.title, cover?.title, nameEffect?.title].filter(Boolean).join(" · ") || "Henüz süs kuşanmadın"}
              </p>
            </div>
            <Link
              href="/ayarlar?bolum=profil"
              className="hidden shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:inline-flex"
            >
              Düzenle
            </Link>
          </div>
        </div>
      </div>

      {error ? <Callout tone="danger">{error}</Callout> : null}

      {/* Kategori seçimi */}
      <div className="rail -mx-4 gap-2 px-4 sm:-mx-5 sm:px-5">
        <button
          type="button"
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
          className={cn(
            "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
            filter === "all" ? "bg-accent text-accent-fg shadow-sm" : "border border-line bg-surface text-muted hover:text-fg",
          )}
        >
          Tümü
          <span className="tabular-nums opacity-70">{items.length}</span>
        </button>
        {kinds.map((kind) => {
          const Icon = KIND_ICONS[kind] ?? Store;
          const count = items.filter((item) => item.kind === kind).length;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setFilter(kind)}
              aria-pressed={filter === kind}
              className={cn(
                "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                filter === kind ? "bg-accent text-accent-fg shadow-sm" : "border border-line bg-surface text-muted hover:text-fg",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {MARKET_ITEM_KIND_LABELS[kind]}
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex flex-col gap-3 rounded-[var(--radius-card)] border bg-surface p-3 shadow-sm transition-colors",
              item.equipped ? "border-accent/60 ring-1 ring-accent/25" : "border-line hover:border-line-strong",
            )}
          >
            <Preview item={item} avatarImage={avatarImage} initial={initial} />

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-sm font-semibold leading-snug">{item.title}</p>
                {item.owned ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : null}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{item.description}</p>
            </div>

            {item.owned ? (
              <button
                type="button"
                onClick={() => void equip(item, !item.equipped)}
                disabled={busyId === item.id}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-60",
                  item.equipped ? "bg-accent-soft text-accent" : "border border-line bg-surface-2 text-fg hover:border-accent/40",
                )}
              >
                {busyId === item.id ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : item.equipped ? (
                  <>
                    <Check className="size-4" aria-hidden="true" /> Kullanılıyor
                  </>
                ) : (
                  "Kuşan"
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPending(item)}
                disabled={busyId === item.id || credits < item.priceCredits}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-mikan text-sm font-semibold text-white transition-opacity disabled:opacity-50"
              >
                {busyId === item.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : `${formatXp(item.priceCredits)} Sakura`}
              </button>
            )}
          </li>
        ))}
      </ul>

      {pending ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-end bg-black/55 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="market-confirm-title"
          onClick={() => setPending(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[var(--radius-card)] border border-line bg-surface p-4 shadow-float sm:rounded-[var(--radius-card)] sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Satın alma onayı</p>
                <h3 id="market-confirm-title" className="mt-0.5 font-display text-lg font-bold leading-snug">
                  {pending.title} alınsın mı?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPending(null)}
                aria-label="Vazgeç"
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3">
              <Preview item={pending} avatarImage={avatarImage} initial={initial} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{pending.description}</p>

            <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Fiyat</dt>
                <dd className="font-semibold tabular-nums">{formatXp(pending.priceCredits)} Sakura</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs text-muted">Kalan bakiye</dt>
                <dd className="font-semibold tabular-nums">{formatXp(Math.max(credits - pending.priceCredits, 0))} Sakura</dd>
              </div>
            </dl>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="h-11 flex-1 rounded-full border border-line bg-surface text-sm font-semibold transition-colors hover:bg-surface-2"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => void buy(pending)}
                disabled={busyId === pending.id || credits < pending.priceCredits}
                className="flex h-11 flex-[1.4] items-center justify-center gap-1.5 rounded-full bg-accent text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-50"
              >
                {busyId === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : "Onayla ve satın al"}
              </button>
            </div>
            <p className="mt-2 text-center text-[0.7rem] text-muted">Satın alma geri alınamaz; öğe kalıcı olarak hesabına eklenir.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
