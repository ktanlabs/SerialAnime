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
 */
export function ProfileShowcase({ showcase, isSelf = false }: ProfileShowcaseProps) {
  const empty =
    showcase.anime.length === 0 &&
    showcase.badges.length === 0 &&
    !showcase.list &&
    showcase.links.length === 0;
  if (empty && !isSelf) return null;

  return (
    <section
      aria-label="Vitrin"
      className="flex min-w-0 flex-col gap-3 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10 sm:p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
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
        <p className="text-sm leading-relaxed text-muted-foreground">
          Vitrinin boş. Kütüphanenden üç anime, kazandığın rozetler, herkese açık bir liste ve
          sosyal bağlantılarını sabitleyerek profilini kişiselleştir.
        </p>
      ) : null}

      {showcase.anime.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:gap-2.5">
          {showcase.anime.map((anime) => (
            <li key={anime.id} className="min-w-0">
              <AnimeCard anime={anime} fluid />
            </li>
          ))}
        </ul>
      ) : null}

      {showcase.badges.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2">
          {showcase.badges.map((badge) => (
            <li
              key={badge.id}
              className="flex items-center gap-1.5 rounded-lg bg-muted/60 py-1 pl-1 pr-2.5"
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
          className="press flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5 hover:bg-muted"
        >
          <span
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-primary"
            aria-hidden="true"
          >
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
        <ul className="flex flex-wrap gap-1.5">
          {showcase.links.map((link) => (
            <li key={link.label}>
              <a
                href={link.url}
                target="_blank"
                rel="nofollow noopener noreferrer me"
                className="press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-input hover:text-foreground"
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
