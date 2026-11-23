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
import { Badge, Callout, EmptyState } from "@/components/ui/kit";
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
    chip: "border-border bg-muted text-muted-foreground",
    dot: "bg-[oklch(0.7_0.01_260)]",
    edge: "hover:border-input",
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
      <div className="grid h-28 w-full place-items-center rounded-xl bg-muted" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- sabit boyutlu küçük önizleme */}
        <img src={item.value} alt="" className="size-20 rounded-full object-cover ring-2 ring-border" />
      </div>
    );
  }

  if (item.kind === "avatar_frame") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-muted" aria-hidden="true">
        <span className="relative grid size-20 place-items-center">
          <AvatarFrame value={item.value} />
          <span
            className={cn(
              "grid size-full place-items-center overflow-hidden rounded-full bg-card text-xl font-bold text-primary ring-1 ring-border",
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
      <div className="grid h-28 w-full place-items-center rounded-xl bg-muted px-3" aria-hidden="true">
        <span
          className={cn(
            "max-w-full truncate text-xl font-bold",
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
      <div className="grid h-28 w-full place-items-center gap-2 rounded-xl bg-muted" aria-hidden="true">
        <ProfilePlaque value={item.value} title={item.title} />
      </div>
    );
  }

  if (item.kind === "animated_badge") {
    return (
      <div className="grid h-28 w-full place-items-center rounded-xl bg-muted" aria-hidden="true">
        <span className="grid size-14 place-items-center rounded-full border border-border bg-card">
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
    <div className="grid h-28 w-full place-items-center rounded-xl bg-muted text-primary" aria-hidden="true">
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
    <div className="overflow-hidden rounded-xl border border-border bg-card" aria-hidden="true">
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
                "grid size-14 place-items-center overflow-hidden rounded-full border-2 border-background bg-muted text-base font-bold text-primary",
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
                  "truncate text-base font-bold leading-tight",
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
          <span className="block h-1.5 w-4/5 rounded-full bg-muted" />
          <span className="block h-1.5 w-3/5 rounded-full bg-muted" />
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
  const [collectionFilter, setCollectionFilter] = useState<"all" | string>("all");
  const [priceSort, setPriceSort] = useState<"default" | "asc" | "desc">("default");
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

  /** Koleksiyonlar ürünlerden türetilir; en kalabalık koleksiyon başta gelir. */
  const collections = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items ?? []) counts.set(item.collection, (counts.get(item.collection) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"));
  }, [items]);

  const visible = useMemo(() => {
    const list = items ?? [];
    return list
      .filter((item) => (kindFilter === "all" ? true : item.kind === kindFilter))
      .filter((item) => (rarityFilter === "all" ? true : item.rarity === rarityFilter))
      .filter((item) => (collectionFilter === "all" ? true : item.collection === collectionFilter))
      .filter((item) => (ownedOnly ? item.owned : true))
      .slice()
      .sort((a, b) => {
        if (priceSort === "asc") return a.priceCredits - b.priceCredits;
        if (priceSort === "desc") return b.priceCredits - a.priceCredits;
        if (a.owned !== b.owned) return a.owned ? 1 : -1;
        return MARKET_RARITY_ORDER[b.rarity] - MARKET_RARITY_ORDER[a.rarity] || a.priceCredits - b.priceCredits;
      });
  }, [items, kindFilter, rarityFilter, collectionFilter, priceSort, ownedOnly]);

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
          <div key={index} className="h-64 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  const pendingEquippedByKind = pending ? equippedMap[pending.kind] === pending.id : false;

  return (
    <div className="flex flex-col gap-5">
      {/* Bakiye ve vitrin durumu */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="flex flex-col justify-between gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mikan/15 text-mikan" aria-hidden="true">
              <ShoppingBag className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Sakura bakiyen</p>
              <p className="text-[1.7rem] font-bold leading-tight tabular-nums">{formatXp(credits)}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Badge tone="accent">{ownedCount} parça</Badge>
            <Badge>{equippedCount} kuşanılmış</Badge>
            <Link href="/gorevler" className="ml-auto inline-flex items-center gap-0.5 font-semibold text-primary hover:underline">
              Sakura kazan
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl bg-muted/30 p-4 ring-1 ring-foreground/8 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">Vitrin kuralı</p>
            <span className="rounded-full bg-background px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground ring-1 ring-foreground/10">
              {MARKET_SHELF_KINDS.length} kategori
            </span>
          </div>
          <p className="text-[1.05rem] font-semibold leading-snug tracking-[-0.02em]">
            Her kategori için tek parça kuşanılır; profilin hepsini bir arada gösterir.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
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
        <div className="rail gap-2" aria-label="Kategoriler">
          <button
            type="button"
            onClick={() => setKindFilter("all")}
            aria-pressed={kindFilter === "all"}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors",
              kindFilter === "all"
                ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:bg-muted/50 hover:text-foreground",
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
                  "flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors",
                  kindFilter === kind
                    ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                    : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:bg-muted/50 hover:text-foreground",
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
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors",
                rarityFilter === rarity
                  ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                  : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground",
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
              "ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors",
              ownedOnly
                ? "bg-success/10 text-success ring-1 ring-success/30"
                : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground",
            )}
          >
            <Check className="size-3.5" aria-hidden="true" />
            Yalnızca bende olanlar
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="shrink-0 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Sıralama
          </span>
          {(
            [
              { id: "default", label: "Önerilen" },
              { id: "asc", label: "Ucuz önce" },
              { id: "desc", label: "Pahalı önce" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPriceSort(option.id)}
              aria-pressed={priceSort === option.id}
              className={cn(
                "inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors",
                priceSort === option.id
                  ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                  : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {collections.length > 1 ? (
          <div className="rail gap-1.5" aria-label="Koleksiyonlar">
            <button
              type="button"
              onClick={() => setCollectionFilter("all")}
              aria-pressed={collectionFilter === "all"}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors",
                collectionFilter === "all"
                  ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                  : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground",
              )}
            >
              Tüm koleksiyonlar
              <span className="tabular-nums opacity-70">{items.length}</span>
            </button>
            {collections.map(([collection, count]) => (
              <button
                key={collection}
                type="button"
                onClick={() => setCollectionFilter(collection)}
                aria-pressed={collectionFilter === collection}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors",
                  collectionFilter === collection
                    ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                    : "bg-muted/30 text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground",
                )}
              >
                {collection}
                <span className="tabular-nums opacity-70">{count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Store}
          title="Bu filtrede parça yok"
          description="Başka bir kategori ya da nadirlik seç."
          action={
            <button
              type="button"
              onClick={() => {
                setKindFilter("all");
                setRarityFilter("all");
                setCollectionFilter("all");
                setPriceSort("default");
                setOwnedOnly(false);
              }}
              className="inline-flex h-9 items-center rounded-lg bg-muted/50 px-3.5 text-sm font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Süzgeçleri temizle
            </button>
          }
        />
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
                    "group flex h-full w-full flex-col gap-2.5 rounded-xl border bg-card p-2.5 text-left transition-[transform,border-color] duration-200 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring sm:p-3",
                    item.equipped ? "border-primary/60" : cn("border-border", rarity.edge),
                    rarity.glow,
                  )}
                >
                  <span className="relative block">
                    <ItemPreview item={item} avatarImage={avatarImage} initial={initial} />
                    <span className="absolute left-1.5 top-1.5">
                      <RarityChip rarity={item.rarity} className="backdrop-blur-sm" />
                    </span>
                    {item.equipped ? (
                      <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-primary-foreground shadow-sm">
                        <Check className="size-3" aria-hidden="true" />
                        Aktif
                      </span>
                    ) : item.owned ? (
                      <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-card/90 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-success shadow-sm backdrop-blur-sm">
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

                  <span className="flex items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="truncate text-[0.65rem] font-semibold text-muted-foreground">
                      {MARKET_ITEM_KIND_LABELS[item.kind]}
                    </span>
                    {item.owned ? (
                      <span className="shrink-0 text-[0.7rem] font-bold text-primary">Aç</span>
                    ) : (
                      <span className="shrink-0 text-[0.72rem] font-bold tabular-nums text-mikan-ink">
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
          <div className="pointer-events-auto relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[var(--radius-sheet)] border border-border bg-card shadow-float sm:max-w-md sm:rounded-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <RarityChip rarity={pending.rarity} />
                  <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {pending.collection}
                  </span>
                </div>
                <h2 className="mt-1 truncate text-xl font-bold tracking-tight">{pending.title}</h2>
              </div>
              <SheetClose
                aria-label="Kapat"
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                <p className="text-sm leading-relaxed text-foreground/90">{pending.description}</p>
                <p className="mt-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">
                  {MARKET_ITEM_KIND_LABELS[pending.kind]} · Profilde anında uygulanır
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-3 text-sm">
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
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-muted/50 text-sm font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-muted disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {busyId === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                      Kuşanmayı kaldır
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void equip(pending, true)}
                      disabled={busyId === pending.id}
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                    >
                      {busyId === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                      Hemen kuşan
                    </button>
                  )}
                  <SheetClose className="grid h-11 shrink-0 place-items-center rounded-lg bg-muted/50 px-4 text-sm font-semibold text-muted-foreground ring-1 ring-foreground/10 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    Kapat
                  </SheetClose>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => void buy(pending)}
                    disabled={busyId === pending.id || credits < pending.priceCredits}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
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
                    <Link href="/gorevler" className="font-semibold text-primary hover:underline">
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
