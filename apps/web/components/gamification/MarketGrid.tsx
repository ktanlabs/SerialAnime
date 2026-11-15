"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Frame,
  ImageIcon,
  Loader2,
  PanelTop,
  ShoppingBag,
  Sparkles,
  Store,
  Type,
  X,
} from "lucide-react";
import {
  MARKET_ITEM_KIND_LABELS,
  MARKET_RARITY_LABELS,
  MARKET_RARITY_ORDER,
  MARKET_SHELF_KINDS,
  formatXp,
  type MarketItemDefinition,
  type MarketItemKind,
  type MarketRarity,
} from "@serialanime/shared";
import { Badge, Callout } from "@/components/ui/kit";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { cn } from "@/lib/core/cn";
import { AvatarFrame, BadgeFlair, ProfilePlaque } from "@/components/profile/AvatarFrame";
import {
  backgroundClass,
  bannerClass,
  frameClass,
  nameEffectClass,
  nameFontClass,
  styleFromEquipped,
} from "@/lib/profile/styles";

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
  profile_background: PanelTop,
  profile_effect: Sparkles,
  name_effect: Sparkles,
  name_font: Type,
  profile_plaque: Store,
  animated_badge: Sparkles,
  avatar: ImageIcon,
  profile_gradient: Store,
  badge_showcase_slot: Check,
};

const RARITY_STYLE: Record<MarketRarity, { chip: string; dot: string; edge: string; glow: string }> = {
  common: {
    chip: "border-line bg-surface-2 text-muted-foreground",
    dot: "bg-[oklch(0.7_0.01_260)]",
    edge: "hover:border-line-strong",
    glow: "",
  },
  rare: {
    chip: "border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300",
    dot: "bg-teal-500",
    edge: "hover:border-teal-500/50",
    glow: "ring-1 ring-teal-500/15",
  },
  epic: {
    chip: "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
    edge: "hover:border-rose-500/50",
    glow: "ring-1 ring-rose-500/15",
  },
  mythic: {
    chip: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    edge: "hover:border-amber-500/55",
    glow: "ring-1 ring-amber-500/20",
  },
};

const KIND_ORDER: MarketItemKind[] = [...MARKET_SHELF_KINDS];

function RarityChip({ rarity, className }: { rarity: MarketRarity; className?: string }) {
  const style = RARITY_STYLE[rarity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.1em]",
        style.chip,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {MARKET_RARITY_LABELS[rarity]}
    </span>
  );
}

/** Kart önizlemesi: öğenin türüne göre gerçek görünümü gösterir. */
function ItemPreview({
  item,
  avatarImage,
  initial,
}: {
  item: MarketItemDefinition;
  avatarImage?: string | null;
  initial: string;
}) {
  if (item.kind === "profile_banner") {
    return (
      <div className={cn("relative h-28 w-full overflow-hidden rounded-xl", bannerClass(item.value))} aria-hidden="true">
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent" />
      </div>
    );
  }

  if (item.kind === "profile_background") {
    return (
      <div className={cn("relative h-28 w-full overflow-hidden rounded-xl", backgroundClass(item.value))} aria-hidden="true">
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" />
      </div>
    );
  }

  if (item.kind === "profile_effect") {
    return (
      <div className="relative h-28 w-full overflow-hidden rounded-xl bg-[oklch(0.2_0.03_280)]" aria-hidden="true">
        <span className={cn("absolute inset-0 overflow-hidden", item.value.replace(/_/g, "-"))} />
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" />
      </div>
    );
  }

  if (item.kind === "avatar") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-surface-2" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- sabit boyutlu küçük önizleme */}
        <img src={item.value} alt="" className="size-20 rounded-full object-cover ring-2 ring-line" />
      </div>
    );
  }

  if (item.kind === "avatar_frame") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-surface-2" aria-hidden="true">
        <span className="relative grid size-20 place-items-center">
          <AvatarFrame value={item.value} />
          <span
            className={cn(
              "grid size-full place-items-center overflow-hidden rounded-full bg-surface font-display text-xl font-bold text-accent ring-1 ring-line",
              frameClass(item.value),
            )}
          >
            {avatarImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- küçük önizleme görseli
              <img src={avatarImage} alt="" className="size-full object-cover" />
            ) : (
              initial
            )}
          </span>
        </span>
      </div>
    );
  }

  if (item.kind === "name_effect" || item.kind === "name_font") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-surface-2 px-3" aria-hidden="true">
        <span
          className={cn(
            "max-w-full truncate font-display text-xl font-bold",
            item.kind === "name_effect" ? nameEffectClass(item.value) : nameFontClass(item.value),
          )}
        >
          {initial}senin adın
        </span>
      </div>
    );
  }

  if (item.kind === "profile_plaque") {
    return (
      <div className="grid h-28 w-full place-items-center gap-2 rounded-xl bg-surface-2" aria-hidden="true">
        <ProfilePlaque value={item.value} title={item.title} />
      </div>
    );
  }

  if (item.kind === "animated_badge") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-surface-2" aria-hidden="true">
        <span className="grid size-14 place-items-center rounded-full border border-line bg-surface">
          <BadgeFlair value={item.value} className="size-8" />
        </span>
      </div>
    );
  }

  if (item.kind === "profile_gradient") {
    return (
      <div className="h-28 w-full overflow-hidden rounded-xl" style={{ background: item.value }} aria-hidden="true" />
    );
  }

  const Icon = KIND_ICONS[item.kind] ?? Store;
  return (
    <div className="grid h-28 w-full place-items-center rounded-xl bg-surface-2 text-accent" aria-hidden="true">
      <Icon className="size-7" strokeWidth={1.7} />
    </div>
  );
}

/** Detay sayfasındaki tam profil önizlemesi: diğer kuşanılmış süslerle birlikte. */
function ShowcaseProfile({
  item,
  equippedMap,
  avatarImage,
  name,
  initial,
}: {
  item: MarketItemDefinition;
  equippedMap: Record<string, string>;
  avatarImage?: string | null;
  name: string;
  initial: string;
}) {
  const style = styleFromEquipped({ ...equippedMap, [item.kind]: item.id });
  const avatar = style.avatar ?? avatarImage;
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface" aria-hidden="true">
      <div
        className={cn("relative h-24 overflow-hidden", style.bannerClass || style.backgroundClass)}
        style={!style.bannerClass && !style.backgroundClass && style.cover ? { background: style.cover } : undefined}
      >
        {!style.bannerClass && !style.backgroundClass && !style.cover ? (
          <div className="accent-gradient absolute inset-0" />
        ) : null}
        {style.effectClass ? (
          <span className={cn("pointer-events-none absolute inset-0 overflow-hidden", style.effectClass)} />
        ) : null}
        <span className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/30 to-transparent" />
      </div>
      <div className="px-3 pb-3">
        <div className="-mt-7 flex items-end gap-2.5">
          <span className="relative shrink-0">
            <AvatarFrame value={style.frameValue ?? ""} />
            <span
              className={cn(
                "grid size-14 place-items-center overflow-hidden rounded-full border-2 border-surface bg-surface-2 font-display text-base font-bold text-accent",
                style.frameClass,
              )}
            >
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- mini önizleme
                <img src={avatar} alt="" className="size-full object-cover" />
              ) : (
                initial
              )}
            </span>
          </span>
          <div className="min-w-0 pb-0.5">
            <div className="flex items-center gap-1.5">
              <p
                className={cn(
                  "truncate font-display text-base font-bold leading-tight",
                  style.nameClass,
                  style.nameFontClass,
                )}
              >
                {name}
              </p>
              {style.flair ? <BadgeFlair value={style.flair} /> : null}
            </div>
            <p className="truncate text-[0.68rem] text-muted-foreground">@{name.toLowerCase().replace(/\s+/g, "")}</p>
          </div>
        </div>
        {style.plaque ? (
          <div className="mt-2">
            <ProfilePlaque value={style.plaque.value} title={style.plaque.title} />
          </div>
        ) : null}
        <div className="mt-2 space-y-1">
          <span className="block h-1.5 w-4/5 rounded-full bg-surface-2" />
          <span className="block h-1.5 w-3/5 rounded-full bg-surface-2" />
        </div>
      </div>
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
  const [kindFilter, setKindFilter] = useState<"all" | MarketItemKind>("all");
  const [rarityFilter, setRarityFilter] = useState<"all" | MarketRarity>("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<MarketItem | null>(null);

  const initial = (displayName?.trim().charAt(0) || "S").toLocaleUpperCase("tr");

  useEffect(() => {
    let alive = true;
    fetch("/api/market", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ items: MarketItem[]; credits: number }>;
      })
      .then((data) => {
        if (!alive) return;
        setItems(data.items);
        setCredits(data.credits);
      })
      .catch(() => alive && setError(GENERIC_ERROR));
    return () => {
      alive = false;
    };
  }, []);

  const equippedMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of items ?? []) if (item.equipped) map[item.kind] = item.id;
    return map;
  }, [items]);

  const kinds = useMemo(() => {
    const present = new Set((items ?? []).map((item) => item.kind));
    return KIND_ORDER.filter((kind) => present.has(kind));
  }, [items]);

  const visible = useMemo(() => {
    const list = items ?? [];
    return list
      .filter((item) => (kindFilter === "all" ? true : item.kind === kindFilter))
      .filter((item) => (rarityFilter === "all" ? true : item.rarity === rarityFilter))
      .filter((item) => (ownedOnly ? item.owned : true))
      .slice()
      .sort((a, b) => {
        if (a.owned !== b.owned) return a.owned ? 1 : -1;
        return MARKET_RARITY_ORDER[b.rarity] - MARKET_RARITY_ORDER[a.rarity] || a.priceCredits - b.priceCredits;
      });
  }, [items, kindFilter, rarityFilter, ownedOnly]);

  const ownedCount = (items ?? []).filter((item) => item.owned).length;
  const equippedCount = (items ?? []).filter((item) => item.equipped).length;

  const equip = useCallback(
    async (item: MarketItem, equipping: boolean) => {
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
        setNotice(equipping ? `${item.title} kuşanıldı. Profilinde görünüyor.` : `${item.title} kaldırıldı.`);
      } catch {
        setError("Değişiklik kaydedilemedi. Tekrar dene.");
      } finally {
        setBusyId(null);
      }
    },
    [],
  );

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
      setNotice(`${item.title} artık senin. Kuşanmak için kartı aç.`);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setBusyId(null);
    }
  }

  if (error && !items) return <Callout tone="danger">{error}</Callout>;
  if (!items) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Market yükleniyor">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
        ))}
      </div>
    );
  }

  const pendingEquippedByKind = pending ? equippedMap[pending.kind] === pending.id : false;

  return (
    <div className="flex flex-col gap-5">
      {/* Bakiye ve vitrin durumu */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
              <ShoppingBag className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Sakura bakiyen</p>
              <p className="font-display text-[1.7rem] font-bold leading-tight tabular-nums">{formatXp(credits)}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Badge tone="accent">{ownedCount} parça</Badge>
            <Badge>{equippedCount} kuşanılmış</Badge>
            <Link href="/gorevler" className="ml-auto inline-flex items-center gap-0.5 font-semibold text-accent hover:underline">
              Sakura kazan
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-[oklch(0.2_0.03_285)] p-4 text-white shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/55">Vitrin kuralı</p>
            <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-white/80">
              {MARKET_SHELF_KINDS.length} kategori
            </span>
          </div>
          <p className="font-display text-[1.05rem] font-bold leading-snug">
            Her kategori için tek parça kuşanılır; profilin hepsini bir arada gösterir.
          </p>
          <p className="text-xs leading-relaxed text-white/65">
            Çerçeve, arka plan, efekt, isim stili ve plaket birbirinden bağımsızdır. Satın aldığın parça kalıcıdır,
            dilediğin zaman değiştirebilirsin.
          </p>
        </div>
      </div>

      {error ? <Callout tone="danger">{error}</Callout> : null}
      {notice ? (
        <Callout tone="success" className="flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="shrink-0 text-xs font-semibold underline">
            Kapat
          </button>
        </Callout>
      ) : null}

      {/* Kategori rafı */}
      <div className="flex flex-col gap-2">
        <div className="rail -mx-3 gap-2 px-3 sm:-mx-5 sm:px-5" aria-label="Kategoriler">
          <button
            type="button"
            onClick={() => setKindFilter("all")}
            aria-pressed={kindFilter === "all"}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
              kindFilter === "all" ? "bg-accent text-accent-fg shadow-sm" : "border border-line bg-surface text-muted-foreground hover:text-fg",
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
                onClick={() => setKindFilter(kind)}
                aria-pressed={kindFilter === kind}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                  kindFilter === kind
                    ? "bg-accent text-accent-fg shadow-sm"
                    : "border border-line bg-surface text-muted-foreground hover:text-fg",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {MARKET_ITEM_KIND_LABELS[kind]}
                <span className="tabular-nums opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "common", "rare", "epic", "mythic"] as const).map((rarity) => (
            <button
              key={rarity}
              type="button"
              onClick={() => setRarityFilter(rarity)}
              aria-pressed={rarityFilter === rarity}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                rarityFilter === rarity
                  ? "border-fg/20 bg-fg/10 text-fg"
                  : "border-line bg-surface text-muted-foreground hover:text-fg",
              )}
            >
              {rarity === "all" ? (
                "Tüm nadirlikler"
              ) : (
                <>
                  <span className={cn("size-1.5 rounded-full", RARITY_STYLE[rarity].dot)} aria-hidden="true" />
                  {MARKET_RARITY_LABELS[rarity]}
                </>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOwnedOnly((value) => !value)}
            aria-pressed={ownedOnly}
            className={cn(
              "ml-auto inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
              ownedOnly ? "border-success/40 bg-success/10 text-success" : "border-line bg-surface text-muted-foreground hover:text-fg",
            )}
          >
            <Check className="size-3.5" aria-hidden="true" />
            Yalnızca bende olanlar
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface/70 px-5 py-10 text-center">
          <p className="font-semibold">Bu filtrede parça yok</p>
          <p className="mt-1 text-sm text-muted-foreground">Başka bir kategori ya da nadirlik seç.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => {
            const rarity = RARITY_STYLE[item.rarity];
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setPending(item);
                    setError(null);
                  }}
                  aria-label={`${item.title} · ${MARKET_RARITY_LABELS[item.rarity]} · ${
                    item.owned ? (item.equipped ? "kuşanılmış" : "sende") : `${formatXp(item.priceCredits)} Sakura`
                  }`}
                  className={cn(
                    "group flex h-full w-full flex-col gap-2.5 rounded-[var(--radius-card)] border bg-surface p-2.5 text-left shadow-sm transition-[transform,border-color] duration-200 active:scale-[0.99] sm:p-3",
                    item.equipped ? "border-accent/60" : cn("border-line", rarity.edge),
                    rarity.glow,
                  )}
                >
                  <span className="relative block">
                    <ItemPreview item={item} avatarImage={avatarImage} initial={initial} />
                    <span className="absolute left-1.5 top-1.5">
                      <RarityChip rarity={item.rarity} className="backdrop-blur-sm" />
                    </span>
                    {item.equipped ? (
                      <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-accent-fg shadow-sm">
                        <Check className="size-3" aria-hidden="true" />
                        Aktif
                      </span>
                    ) : item.owned ? (
                      <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-success shadow-sm backdrop-blur-sm">
                        <Check className="size-3" aria-hidden="true" />
                        Sende
                      </span>
                    ) : null}
                  </span>

                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.82rem] font-bold leading-snug sm:text-sm">{item.title}</span>
                    <span className="mt-0.5 truncate text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
                      {item.collection}
                    </span>
                  </span>

                  <span className="flex items-center justify-between gap-2 border-t border-line pt-2">
                    <span className="truncate text-[0.65rem] font-semibold text-muted-foreground">
                      {MARKET_ITEM_KIND_LABELS[item.kind]}
                    </span>
                    {item.owned ? (
                      <span className="shrink-0 text-[0.7rem] font-bold text-accent">Aç</span>
                    ) : (
                      <span className="shrink-0 text-[0.72rem] font-bold tabular-nums text-mikan">
                        {formatXp(item.priceCredits)}
                        <span className="ml-1 font-semibold text-muted-foreground">Sakura</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending ? `${pending.title} detayı` : "Market öğesi"}
        contentClassName="pointer-events-none fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
        overlayClassName="z-[70]"
      >
        {pending ? (
          <div className="pointer-events-auto relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[var(--radius-sheet)] border border-line bg-surface shadow-float sm:max-w-md sm:rounded-[var(--radius-sheet)]">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <RarityChip rarity={pending.rarity} />
                  <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {pending.collection}
                  </span>
                </div>
                <h2 className="mt-1 truncate font-display text-xl font-bold tracking-tight">{pending.title}</h2>
              </div>
              <SheetClose
                aria-label="Kapat"
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <X className="size-4" aria-hidden="true" />
              </SheetClose>
            </div>

            <div className="flex flex-col gap-4 p-4">
              <ShowcaseProfile
                item={pending}
                equippedMap={equippedMap}
                avatarImage={avatarImage}
                name={displayName || "Sen"}
                initial={initial}
              />

              <div>
                <p className="text-sm leading-relaxed text-fg/90">{pending.description}</p>
                <p className="mt-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">
                  {MARKET_ITEM_KIND_LABELS[pending.kind]} · Profilde anında uygulanır
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">{pending.owned ? "Durum" : "Fiyat"}</dt>
                  <dd className="font-semibold tabular-nums">
                    {pending.owned ? "Sende" : `${formatXp(pending.priceCredits)} Sakura`}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-xs text-muted-foreground">{pending.owned ? "Kuşanma" : "Kalan bakiye"}</dt>
                  <dd className="font-semibold tabular-nums">
                    {pending.owned
                      ? pendingEquippedByKind
                        ? "Aktif"
                        : "Hazır"
                      : `${formatXp(Math.max(credits - pending.priceCredits, 0))} Sakura`}
                  </dd>
                </div>
              </dl>

              {error ? <Callout tone="danger">{error}</Callout> : null}

              {pending.owned ? (
                <div className="flex gap-2">
                  {pendingEquippedByKind ? (
                    <button
                      type="button"
                      onClick={() => void equip(pending, false)}
                      disabled={busyId === pending.id}
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-line bg-surface text-sm font-semibold transition-colors hover:bg-surface-2 disabled:opacity-60"
                    >
                      {busyId === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                      Kuşanmayı kaldır
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void equip(pending, true)}
                      disabled={busyId === pending.id}
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-60"
                    >
                      {busyId === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                      Hemen kuşan
                    </button>
                  )}
                  <SheetClose className="grid h-11 shrink-0 place-items-center rounded-full border border-line px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-fg">
                    Kapat
                  </SheetClose>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => void buy(pending)}
                    disabled={busyId === pending.id || credits < pending.priceCredits}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-accent text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-50"
                  >
                    {busyId === pending.id ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : credits < pending.priceCredits ? (
                      "Yeterli Sakura yok"
                    ) : (
                      `Satın al · ${formatXp(pending.priceCredits)} Sakura`
                    )}
                  </button>
                  <p className="text-center text-[0.7rem] text-muted-foreground">
                    Satın alma geri alınamaz; parça kalıcı olarak hesabına eklenir.{" "}
                    <Link href="/gorevler" className="font-semibold text-accent hover:underline">
                      Sakura kazan
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
