import Link from "next/link";
import { ExternalLink, ListVideo, Pencil, Sparkles } from "lucide-react";
import { SOCIAL_LINK_LABEL_TEXT } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { BadgeArt } from "@/components/gamification/BadgeArt";
import type { ProfileShowcase as Showcase } from "@/lib/profile/showcase";

interface ProfileShowcaseProps {
  showcase: Showcase;
  /** Sahibine boş vitrin için düzenleme çağrısı gösterilir. */
  isSelf?: boolean;
}

/**
 * Profildeki vitrin: sabitlenmiş animeler, sabitlenmiş liste ve sosyal bağlantılar.
 * Anonim ziyaretçide boş vitrin hiç çizilmez; sahibinde düzenleme çağrısı görünür.
 *
 * Vitrin bir kart değil, profilin kendi rafıdır: başlık tipografiyle taşınır, afişler
 * çıplak durur, liste ve bağlantılar ince yüzeyler üzerinde akar.
 */
export function ProfileShowcase({ showcase, isSelf = false }: ProfileShowcaseProps) {
  const empty =
    showcase.anime.length === 0 &&
    showcase.badges.length === 0 &&
    !showcase.list &&
    showcase.links.length === 0;
  if (empty && !isSelf) return null;

  return (
    <section aria-label="Vitrin" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[1.05rem] font-semibold tracking-[-0.02em] sm:text-lg">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          Vitrin
        </h2>
        {isSelf ? (
          <Link
            href="/ayarlar?bolum=profil"
            className="press inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Düzenle
          </Link>
        ) : null}
      </div>

      {empty ? (
        <p className="rounded-xl bg-muted/40 px-4 py-3.5 text-sm leading-relaxed text-muted-foreground text-pretty">
          Vitrinin boş. Kütüphanenden üç anime, kazandığın rozetler, herkese açık bir liste ve
          sosyal bağlantılarını sabitleyerek profilini kişiselleştir.
        </p>
      ) : null}

      {showcase.anime.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {showcase.anime.map((anime) => (
            <li key={anime.id} className="min-w-0">
              <AnimeCard anime={anime} fluid hideQuickAction />
            </li>
          ))}
        </ul>
      ) : null}

      {showcase.badges.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2">
          {showcase.badges.map((badge) => (
            <li
              key={badge.id}
              className="flex items-center gap-1.5 rounded-lg bg-muted/40 py-1 pr-2.5 pl-1"
            >
              <BadgeArt symbol={badge.symbol} rarity={badge.rarity} size={24} />
              <span className="text-xs font-medium">{badge.title}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {showcase.list ? (
        <Link
          href={`/liste/${showcase.list.id}`}
          className="press flex items-center gap-3 rounded-lg bg-muted/40 px-3.5 py-3 hover:bg-muted/70"
        >
          <span className="text-muted-foreground" aria-hidden="true">
            <ListVideo className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{showcase.list.name}</span>
            <span className="block text-xs text-muted-foreground">
              {showcase.list.itemCount} anime · sabitlenmiş liste
            </span>
          </span>
        </Link>
      ) : null}

      {showcase.links.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {showcase.links.map((link) => (
            <li key={link.label}>
              <a
                href={link.url}
                target="_blank"
                rel="nofollow noopener noreferrer me"
                className="press inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {SOCIAL_LINK_LABEL_TEXT[link.label]}
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
