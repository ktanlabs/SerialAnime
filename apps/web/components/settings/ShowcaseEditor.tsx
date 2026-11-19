"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  BADGE_SHOWCASE_LIMIT,
  SHOWCASE_ANIME_LIMIT,
  SOCIAL_LINKS_LIMIT,
  SOCIAL_LINK_LABELS,
  SOCIAL_LINK_LABEL_TEXT,
  SOCIAL_LINK_PLACEHOLDERS,
  isSocialLinkLabel,
  type BadgeRarity,
  type BadgeSymbol,
  type ProfileSocialLink,
  type SocialLinkLabel,
} from "@serialanime/shared";
import { BadgeArt } from "@/components/gamification/BadgeArt";
import { cn } from "@/lib/core/cn";

interface LibraryOption {
  id: number;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
}

interface ListOption {
  id: number;
  name: string;
  itemCount: number;
}

interface BadgeOption {
  id: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  symbol: BadgeSymbol;
}

interface ShowcaseEditorProps {
  initialAnimeIds: number[];
  initialBadgeIds: string[];
  initialListId: number | null;
  initialLinks: ProfileSocialLink[];
  library: LibraryOption[];
  badges: BadgeOption[];
  lists: ListOption[];
}

/**
 * Vitrin düzenleyicisi: kütüphaneden üç anime, herkese açık bir liste ve sosyal bağlantılar.
 * Anime/liste ile bağlantılar ayrı kaydedilir; ikisi de sunucuda yeniden doğrulanır.
 */
export function ShowcaseEditor({
  initialAnimeIds,
  initialBadgeIds,
  initialListId,
  initialLinks,
  library,
  badges,
  lists,
}: ShowcaseEditorProps) {
  const [animeIds, setAnimeIds] = useState(initialAnimeIds);
  const [savedAnimeIds, setSavedAnimeIds] = useState(initialAnimeIds);
  const [badgeIds, setBadgeIds] = useState(initialBadgeIds);
  const [savedBadgeIds, setSavedBadgeIds] = useState(initialBadgeIds);
  const [listId, setListId] = useState<number | null>(initialListId);
  const [savedListId, setSavedListId] = useState<number | null>(initialListId);
  const [savingPins, setSavingPins] = useState(false);
  const [pinsNotice, setPinsNotice] = useState<string | null>(null);
  const [pinsError, setPinsError] = useState<string | null>(null);

  const [links, setLinks] = useState<ProfileSocialLink[]>(initialLinks);
  const [savedLinks, setSavedLinks] = useState<ProfileSocialLink[]>(initialLinks);
  const [savingLinks, setSavingLinks] = useState(false);
  const [linksNotice, setLinksNotice] = useState<string | null>(null);
  const [linksError, setLinksError] = useState<string | null>(null);

  const pinsDirty =
    listId !== savedListId ||
    animeIds.length !== savedAnimeIds.length ||
    animeIds.some((id, index) => id !== savedAnimeIds[index]) ||
    badgeIds.length !== savedBadgeIds.length ||
    badgeIds.some((id, index) => id !== savedBadgeIds[index]);

  const linksDirty = JSON.stringify(links) !== JSON.stringify(savedLinks);

  function toggleBadge(id: string) {
    setPinsNotice(null);
    setBadgeIds((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length >= BADGE_SHOWCASE_LIMIT) return current;
      return [...current, id];
    });
  }

  /** Seçili öğeyi bir sıra yukarı/aşağı taşır; uçlarda hiçbir şey değişmez. */
  function moveIn<T>(list: T[], index: number, direction: -1 | 1): T[] {
    const target = index + direction;
    if (index < 0 || target < 0 || target >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    return next;
  }

  function moveAnime(index: number, direction: -1 | 1) {
    setPinsNotice(null);
    setAnimeIds((current) => moveIn(current, index, direction));
  }

  function moveBadge(index: number, direction: -1 | 1) {
    setPinsNotice(null);
    setBadgeIds((current) => moveIn(current, index, direction));
  }

  function toggleAnime(id: number) {
    setPinsNotice(null);
    setAnimeIds((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length >= SHOWCASE_ANIME_LIMIT) return current;
      return [...current, id];
    });
  }

  async function savePins() {
    setSavingPins(true);
    setPinsError(null);
    setPinsNotice(null);
    try {
      const response = await fetch("/api/profile/showcase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeIds, badgeIds, listId }),
      });
      if (!response.ok) throw new Error();
      setSavedAnimeIds(animeIds);
      setSavedBadgeIds(badgeIds);
      setSavedListId(listId);
      setPinsNotice("Vitrin kaydedildi.");
    } catch {
      setPinsError("Vitrin kaydedilemedi. Seçimlerini kontrol edip tekrar dene.");
    } finally {
      setSavingPins(false);
    }
  }

  function updateLink(index: number, patch: Partial<ProfileSocialLink>) {
    setLinksNotice(null);
    setLinks((current) =>
      current.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function addLink() {
    if (links.length >= SOCIAL_LINKS_LIMIT) return;
    const used = new Set(links.map((link) => link.label));
    const next = SOCIAL_LINK_LABELS.find((label) => !used.has(label)) ?? "website";
    setLinksNotice(null);
    setLinks((current) => [...current, { label: next, url: "" }]);
  }

  async function saveLinks() {
    setSavingLinks(true);
    setLinksError(null);
    setLinksNotice(null);
    try {
      const response = await fetch("/api/profile/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ links }),
      });
      const data = (await response.json().catch(() => null)) as {
        links?: ProfileSocialLink[];
      } | null;
      if (!response.ok || !data?.links) throw new Error();
      setLinks(data.links);
      setSavedLinks(data.links);
      setLinksNotice("Bağlantılar kaydedildi.");
    } catch {
      setLinksError("Bağlantılar kaydedilemedi. Adreslerin https ile başladığından emin ol.");
    } finally {
      setSavingLinks(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Sabitlenen animeler
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Kütüphanenden en fazla {SHOWCASE_ANIME_LIMIT} anime seç. Sıra, seçtiğin sıradır.
        </p>

        {library.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
            Vitrin için önce kütüphanene anime ekle.
          </p>
        ) : (
          <ul className="mt-2.5 grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
            {library.map((item) => {
              const position = animeIds.indexOf(item.id);
              const selected = position >= 0;
              const disabled = !selected && animeIds.length >= SHOWCASE_ANIME_LIMIT;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggleAnime(item.id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={cn(
                      "group relative w-full overflow-hidden rounded-lg text-left ring-1 transition-[box-shadow,opacity]",
                      selected ? "ring-2 ring-primary" : "ring-foreground/10",
                      disabled ? "opacity-40" : "hover:ring-foreground/25",
                    )}
                  >
                    <span
                      className="relative block aspect-[2/3] bg-muted"
                      style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                    >
                      {item.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- küçük sabit önizleme
                        <img
                          src={item.coverUrl}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : null}
                    </span>
                    {selected ? (
                      <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-md bg-primary text-[0.68rem] font-bold text-primary-foreground">
                        {position + 1}
                      </span>
                    ) : null}
                    <span className="block truncate px-1 py-1 text-[0.68rem] leading-tight text-muted-foreground">
                      {item.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <label className="mt-4 block text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Sabitlenen rozetler
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Kazandığın rozetlerden en fazla {BADGE_SHOWCASE_LIMIT} tanesini sergile.
        </p>
        {badges.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
            Henüz rozetin yok.{" "}
            <Link href="/gorevler" className="font-semibold text-primary hover:underline">
              Görevleri tamamla
            </Link>
            ve rozet kazan.
          </p>
        ) : (
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {badges.map((badge) => {
              const position = badgeIds.indexOf(badge.id);
              const selected = position >= 0;
              const disabled = !selected && badgeIds.length >= BADGE_SHOWCASE_LIMIT;
              return (
                <li key={badge.id}>
                  <button
                    type="button"
                    onClick={() => toggleBadge(badge.id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    title={badge.description}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition-colors",
                      selected
                        ? "border-primary bg-accent-soft"
                        : "border-border bg-card hover:border-input",
                      disabled ? "opacity-40" : "",
                    )}
                  >
                    <BadgeArt symbol={badge.symbol} rarity={badge.rarity} size={26} />
                    <span className="text-xs font-medium">{badge.title}</span>
                    {selected ? (
                      <span className="text-[0.68rem] font-bold text-primary">{position + 1}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <label className="mt-4 block text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Sabitlenen liste
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Yalnızca herkese açık listeler sabitlenebilir.
        </p>
        <select
          value={listId ?? ""}
          onChange={(event) => {
            setPinsNotice(null);
            setListId(event.target.value ? Number(event.target.value) : null);
          }}
          className="mt-2 h-11 w-full rounded-lg border border-border bg-card px-3 text-base outline-none focus:border-primary"
        >
          <option value="">Liste sabitleme</option>
          {lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name} · {list.itemCount} anime
            </option>
          ))}
        </select>
        {lists.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Herkese açık listen yok.{" "}
            <Link href="/listelerim/listeler" className="font-semibold text-primary hover:underline">
              Liste oluştur
            </Link>
            .
          </p>
        ) : null}

        {animeIds.length + badgeIds.length > 1 ? (
          <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3">
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Seçilen sıra
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Vitrinde bu sırayla görünür: animeler soldan sağa, rozetler yan yana.
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {animeIds.map((id, index) => {
                const item = library.find((entry) => entry.id === id);
                return (
                  <li
                    key={`anime-${id}`}
                    className="flex items-center gap-2 rounded-md bg-card px-2 py-1.5 ring-1 ring-border"
                  >
                    <span className="grid size-5 place-items-center rounded bg-accent-soft text-[0.7rem] font-bold text-primary">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{item?.title ?? `#${id}`}</span>
                    <span className="text-[0.7rem] uppercase tracking-wide text-muted-foreground">anime</span>
                    <OrderButtons
                      label={item?.title ?? `#${id}`}
                      first={index === 0}
                      last={index === animeIds.length - 1}
                      onUp={() => moveAnime(index, -1)}
                      onDown={() => moveAnime(index, 1)}
                    />
                  </li>
                );
              })}
              {badgeIds.map((id, index) => {
                const item = badges.find((entry) => entry.id === id);
                return (
                  <li
                    key={`badge-${id}`}
                    className="flex items-center gap-2 rounded-md bg-card px-2 py-1.5 ring-1 ring-border"
                  >
                    <span className="grid size-5 place-items-center rounded bg-accent-soft text-[0.7rem] font-bold text-primary">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{item?.title ?? id}</span>
                    <span className="text-[0.7rem] uppercase tracking-wide text-muted-foreground">rozet</span>
                    <OrderButtons
                      label={item?.title ?? id}
                      first={index === 0}
                      last={index === badgeIds.length - 1}
                      onUp={() => moveBadge(index, -1)}
                      onDown={() => moveBadge(index, 1)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void savePins()}
            disabled={!pinsDirty || savingPins}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {savingPins ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            Vitrini kaydet
          </button>
          {pinsDirty ? (
            <button
              type="button"
              onClick={() => {
                setAnimeIds(savedAnimeIds);
                setBadgeIds(savedBadgeIds);
                setListId(savedListId);
                setPinsNotice(null);
              }}
              className="h-10 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              Geri al
            </button>
          ) : null}
          {animeIds.length >= SHOWCASE_ANIME_LIMIT ? (
            <span className="text-xs text-muted-foreground">
              {SHOWCASE_ANIME_LIMIT} anime sınırı dolu.
            </span>
          ) : null}
        </div>
        {pinsNotice ? (
          <p role="status" className="mt-2 text-sm font-semibold text-success">
            {pinsNotice}
          </p>
        ) : null}
        {pinsError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {pinsError}
          </p>
        ) : null}
      </div>

      <div className="border-t border-border pt-6">
        <h3 className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Sosyal bağlantılar
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          En fazla {SOCIAL_LINKS_LIMIT} bağlantı. Yalnızca https adresleri kabul edilir.
        </p>

        <ul className="mt-3 flex flex-col gap-2">
          {links.map((link, index) => {
            const used = new Set(links.map((entry) => entry.label));
            return (
              <li key={index} className="flex items-start gap-2">
                <select
                  value={link.label}
                  aria-label="Bağlantı türü"
                  onChange={(event) => {
                    if (isSocialLinkLabel(event.target.value)) {
                      updateLink(index, { label: event.target.value as SocialLinkLabel });
                    }
                  }}
                  className="h-11 w-28 shrink-0 rounded-lg border border-border bg-card px-2 text-sm outline-none focus:border-primary"
                >
                  {SOCIAL_LINK_LABELS.map((label) => (
                    <option key={label} value={label} disabled={label !== link.label && used.has(label)}>
                      {SOCIAL_LINK_LABEL_TEXT[label]}
                    </option>
                  ))}
                </select>
                <input
                  value={link.url}
                  onChange={(event) => updateLink(index, { url: event.target.value })}
                  placeholder={SOCIAL_LINK_PLACEHOLDERS[link.label]}
                  inputMode="url"
                  autoCapitalize="none"
                  className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-base outline-none focus:border-primary"
                />
                <button
                  type="button"
                  aria-label={`${SOCIAL_LINK_LABEL_TEXT[link.label]} bağlantısını kaldır`}
                  onClick={() => {
                    setLinksNotice(null);
                    setLinks((current) => current.filter((_, entryIndex) => entryIndex !== index));
                  }}
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {links.length < SOCIAL_LINKS_LIMIT ? (
            <button
              type="button"
              onClick={addLink}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Plus className="size-4" aria-hidden="true" />
              Bağlantı ekle
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void saveLinks()}
            disabled={!linksDirty || savingLinks}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {savingLinks ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            Bağlantıları kaydet
          </button>
        </div>
        {linksNotice ? (
          <p role="status" className="mt-2 text-sm font-semibold text-success">
            {linksNotice}
          </p>
        ) : null}
        {linksError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {linksError}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Sıra düğmeleri: klavye ve ekran okuyucu için etiketli, uçlarda devre dışı. */
function OrderButtons({
  label,
  first,
  last,
  onUp,
  onDown,
}: {
  label: string;
  first: boolean;
  last: boolean;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <button
        type="button"
        onClick={onUp}
        disabled={first}
        aria-label={`${label} öğesini yukarı taşı`}
        className="grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
      >
        <ArrowUp className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDown}
        disabled={last}
        aria-label={`${label} öğesini aşağı taşı`}
        className="grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
      >
        <ArrowDown className="size-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}
