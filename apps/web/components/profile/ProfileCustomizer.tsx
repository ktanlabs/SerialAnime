"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Loader2, Lock, Save, ShoppingBag, Sparkles } from "lucide-react";
import { MARKET_ITEM_KIND_LABELS, MARKET_RARITY_LABELS, type MarketItemKind, type MarketRarity } from "@serialanime/shared";
import { BadgeFlair, ProfilePlaque } from "@/components/profile/AvatarFrame";
import { backgroundClass, bannerClass, frameClass, nameFontClass, type EquippableItem } from "@/lib/profile/styles";
import { cn } from "@/lib/core/cn";

const SECTIONS: { kind: MarketItemKind; title: string; hint: string }[] = [
  { kind: "avatar", title: "Karakter fotoğrafı", hint: "Marketten açtığın karakter fotoğrafını kuşan." },
  { kind: "avatar_frame", title: "Karakter çerçevesi", hint: "Avatarının etrafında canlı bir süs." },
  { kind: "profile_banner", title: "Profil bannerı", hint: "Profil üst kısmında hareket eden kapak." },
  { kind: "profile_background", title: "Profil arka planı", hint: "Banner yokken görünen sahne." },
  { kind: "profile_effect", title: "Profil efekti", hint: "Kapak üzerinde süzülen parçacıklar." },
  { kind: "name_effect", title: "İsim efekti", hint: "Kullanıcı adının renk ve ışık görünümü." },
  { kind: "name_font", title: "İsim fontu", hint: "Kullanıcı adının tipografisi." },
  { kind: "profile_plaque", title: "Profil plaketi", hint: "İsminin altında duran rütbe mührü." },
  { kind: "animated_badge", title: "Animasyonlu rozet", hint: "İsminin yanında duran küçük amblem." },
  { kind: "profile_gradient", title: "Profil gradyanı", hint: "Banner yokken görünen renk geçişi." },
];

interface ProfileCustomizerProps {
  initialBio: string | null;
  equippables: EquippableItem[];
  credits: number;
}

/**
 * Vitrin özelleştiricisi: durum metni + markette açılmış süsler.
 * Satın alma market sayfasında; burada yalnızca sahip olunanlar kuşanılır.
 */
export function ProfileCustomizer({ initialBio, equippables, credits }: ProfileCustomizerProps) {
  const [bio, setBio] = useState(initialBio ?? "");
  const [savedBio, setSavedBio] = useState(initialBio ?? "");
  const [items, setItems] = useState(equippables);
  const [savingBio, setSavingBio] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const bioDirty = bio.trim() !== savedBio.trim();

  async function saveBio() {
    setSavingBio(true);
    setError(null);
    try {
      const response = await fetch("/api/profile/bio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio }),
      });
      const data = (await response.json().catch(() => null)) as { bio?: string | null } | null;
      if (!response.ok) throw new Error();
      setSavedBio(data?.bio ?? "");
      setBio(data?.bio ?? "");
      setNotice("Durum güncellendi.");
    } catch {
      setError("Durum kaydedilemedi. Tekrar dene.");
    } finally {
      setSavingBio(false);
    }
  }

  async function equip(item: EquippableItem | null, kind: MarketItemKind) {
    const key = item?.id ?? `clear:${kind}`;
    if (pending) return;
    setPending(key);
    setError(null);
    try {
      const response = await fetch("/api/market/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item ? { itemId: item.id } : { itemId: null, kind }),
      });
      if (!response.ok) throw new Error();
      setItems((current) =>
        current.map((entry) => (entry.kind === kind ? { ...entry, equipped: item ? entry.id === item.id : false } : entry)),
      );
      setNotice(item ? `${item.title} kuşanıldı.` : "Süs kaldırıldı.");
    } catch {
      setError("Değişiklik kaydedilemedi. Tekrar dene.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Durum metni */}
      <div>
        <label htmlFor="profile-status" className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">
          Durum
        </label>
        <textarea
          id="profile-status"
          value={bio}
          onChange={(event) => setBio(event.target.value.slice(0, 160))}
          rows={3}
          placeholder="Profilinde görünecek kısa bir cümle…"
          className="mt-2 w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:border-primary"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">{bio.length}/160</span>
          <button
            type="button"
            onClick={() => void saveBio()}
            disabled={!bioDirty || savingBio}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {savingBio ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Kaydet
          </button>
        </div>
      </div>

      {notice ? (
        <p role="status" className="text-sm font-semibold text-success">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {SECTIONS.map((section) => {
        const owned = items.filter((item) => item.kind === section.kind && item.owned);
        const active = items.find((item) => item.kind === section.kind && item.equipped) ?? null;
        return (
          <section key={section.kind} aria-label={section.title}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[0.8rem] font-bold uppercase tracking-wider text-muted-foreground">{section.title}</h3>
              <Link href="/market" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                <ShoppingBag className="size-3.5" aria-hidden="true" />
                {credits} Sakura
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{section.hint}</p>

            {owned.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
                Henüz sahip olduğun {MARKET_ITEM_KIND_LABELS[section.kind].toLowerCase()} yok.{" "}
                <Link href="/market" className="font-semibold text-primary hover:underline">
                  Marketten aç
                </Link>
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void equip(null, section.kind)}
                  className={cn(
                    "h-9 rounded-lg border px-3 text-xs font-semibold transition-colors",
                    active === null ? "border-primary bg-accent-soft text-primary" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  Yok
                </button>
                {owned.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void equip(item, section.kind)}
                    aria-pressed={item.equipped}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                      item.equipped ? "border-primary bg-accent-soft text-primary" : "border-border bg-card text-muted-foreground hover:text-foreground",
                      pending === item.id && "opacity-60",
                    )}
                  >
                    {section.kind === "profile_gradient" ? (
                      <span className="size-3.5 rounded-full" style={{ background: item.value }} aria-hidden="true" />
                    ) : null}
                    {section.kind === "profile_banner" ? (
                      <span className={cn("size-4 rounded-sm", bannerClass(item.value))} aria-hidden="true" />
                    ) : null}
                    {section.kind === "avatar" ? (
                      // eslint-disable-next-line @next/next/no-img-element -- 16px önizleme
                      <img src={item.value} alt="" className="size-4 rounded-full object-cover" />
                    ) : null}
                    {section.kind === "avatar_frame" ? (
                      <span className={cn("size-3.5 rounded-full bg-muted", frameClass(item.value))} aria-hidden="true" />
                    ) : null}
                    {section.kind === "name_effect" ? <Sparkles className="size-3.5" aria-hidden="true" /> : null}
                    {section.kind === "profile_background" ? (
                      <span className={cn("size-4 rounded-sm", backgroundClass(item.value))} aria-hidden="true" />
                    ) : null}
                    {section.kind === "profile_effect" ? <Sparkles className="size-3.5" aria-hidden="true" /> : null}
                    {section.kind === "name_font" ? (
                      <span className={cn("text-[0.7rem]", nameFontClass(item.value))}>Aa</span>
                    ) : null}
                    {section.kind === "profile_plaque" ? (
                      <ProfilePlaque value={item.value} title={item.title} />
                    ) : null}
                    {section.kind === "animated_badge" ? <BadgeFlair value={item.value} className="size-3.5" /> : null}
                    {item.title}
                    {item.equipped ? <Check className="size-3.5" aria-hidden="true" /> : null}
                    <span className="sr-only">
                      {MARKET_RARITY_LABELS[item.rarity as MarketRarity] ?? ""}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {lockedCount(items, section.kind) > 0 ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                {lockedCount(items, section.kind)} öğe daha markette seni bekliyor.
              </p>
            ) : null}
          </section>
        );
      })}

      <p className="text-xs text-muted-foreground">
        Satın aldığın süsler burada görünür. Market avatarı seçtiğinde profil fotoğrafın da o karakter olur; hazır avatarlardan birini seçmek bu kuşanmayı kaldırır.
      </p>
    </div>
  );
}

function lockedCount(items: EquippableItem[], kind: MarketItemKind): number {
  return items.filter((item) => item.kind === kind && !item.owned).length;
}
