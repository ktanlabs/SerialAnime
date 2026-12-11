import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, Ban, CalendarDays, Lock, Palette, PenLine, Star } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";
import type { ProfileStyle } from "@/lib/profile/styles";
import { AvatarFrame, ProfilePlaque } from "@/components/profile/AvatarFrame";

interface ProfileStat {
  value: ReactNode;
  label: string;
  /** Sayıya tıklanınca açılacak liste (ör. takipçiler). */
  href?: string;
}

interface ProfileHeroProps {
  name: string;
  handle: string;
  image: string | null;
  bio: string | null;
  style: ProfileStyle;
  isPrivate: boolean;
  /** Profil sahibi mi? Düzenle bağlantıları yalnızca sahibine gösterilir. */
  isSelf?: boolean;
  /** Sahip değilse takip/mesaj düğmeleri buradan gelir. */
  actions?: ReactNode;
  stats?: ProfileStat[];
  /** Çevrimiçi durumu gibi küçük bir rozet. */
  presence?: ReactNode;
  joinedLabel?: string | null;
  /** "Kurucu" / "Moderatör" gibi yetkili rol etiketi. */
  roleLabel?: "Kurucu" | "Moderatör" | null;
  /** Hesap yasaklandı mı? Rozet olarak gösterilir (profil ve mesajlaşma kapalı). */
  banned?: boolean;
}

/**
 * Profil başlığı — fotoğraftaki afiş düzeni.
 *
 * Kapak ekranın kenarına kadar akar, avatar kapaktan taşar. Sağ üstte düzenle
 * ve özelleştir düğmeleri durur. Ad büyük ve sıkıdır; altında tek satır durum
 * rozeti, ardından noktalarla ayrılmış sayı satırı gelir. Kart çerçevesi yoktur.
 */
export function ProfileHero({
  name,
  handle,
  image,
  bio,
  style,
  isPrivate,
  isSelf = true,
  actions,
  stats = [],
  presence,
  joinedLabel,
  roleLabel = null,
  banned = false,
}: ProfileHeroProps) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr") || "S";
  const avatar = style.avatar ?? image;

  return (
    <section aria-label="Profil bilgileri" className="flex min-w-0 flex-col">
      <div
        className={cn(
          "relative -mx-(--page-gutter) h-44 overflow-hidden sm:mx-0 sm:h-52 sm:rounded-surface",
          style.bannerClass || style.backgroundClass,
        )}
        style={
          !style.bannerClass && !style.backgroundClass
            ? style.cover
              ? { background: style.cover }
              : undefined
            : undefined
        }
      >
        {!style.bannerClass && !style.backgroundClass && !style.cover ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_28%,var(--card)),var(--card))]"
          />
        ) : null}
        {style.effectClass ? (
          <span
            aria-hidden="true"
            className={cn("pointer-events-none absolute inset-0 overflow-hidden", style.effectClass)}
          />
        ) : null}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(to_top,var(--background),transparent)]"
        />
      </div>

      <div className="-mt-12 flex items-end justify-between gap-3 px-1">
        <span className="relative shrink-0">
          <AvatarFrame value={style.frameValue ?? ""} />
          <span
            className={cn(
              "relative grid size-22 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-background bg-muted text-2xl font-semibold text-muted-foreground",
              style.frameClass,
            )}
          >
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- avatar boyutu sabit
              <img src={avatar} alt="" className="size-full object-cover" />
            ) : (
              initial
            )}
          </span>
        </span>

        <div className="flex min-w-0 items-center gap-2 pb-1">
          {presence}
          {actions}
          {isSelf && !actions ? (
            <>
              <Link
                href="/ayarlar?bolum=profil"
                aria-label="Profili düzenle"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "default" }),
                  "h-9 gap-1 px-2.5 text-[0.75rem]",
                )}
              >
                <PenLine className="size-3.5" aria-hidden="true" />
                Düzenle
              </Link>
              <Link
                href="/market"
                aria-label="Profili özelleştir"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "default" }),
                  "h-9 gap-1 px-2.5 text-[0.75rem]",
                )}
              >
                <Palette className="size-3.5" aria-hidden="true" />
                Özelleştir
              </Link>
            </>
          ) : null}
        </div>
      </div>

      <div className="mt-3 min-w-0 px-1">
        <h1
          className={cn(
            "min-w-0 max-w-full break-words font-secondary text-[1.75rem] font-bold leading-[1.08] tracking-[-0.035em] sm:text-[2.1rem]",
            style.nameClass,
            style.nameFontClass,
          )}
        >
          {name}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {roleLabel ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-full border bg-secondary px-2.5 text-[0.72rem] font-semibold">
              <BadgeCheck className="size-3.5 text-primary" aria-hidden="true" />
              {roleLabel}
            </span>
          ) : null}
          {!roleLabel && !banned ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-full border bg-secondary px-2.5 text-[0.72rem] font-semibold">
              <BadgeCheck className="size-3.5 text-primary" aria-hidden="true" />
              Aktif üye
            </span>
          ) : null}
          {banned ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-full bg-destructive/12 px-2.5 text-[0.72rem] font-semibold text-destructive">
              <Ban className="size-3.5" aria-hidden="true" />
              Yasaklı
            </span>
          ) : null}
          {isPrivate ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-full border bg-secondary px-2.5 text-[0.72rem] font-semibold text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" />
              Gizli
            </span>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-muted-foreground">
          <span className="truncate">@{handle}</span>
          {style.plaque ? (
            <>
              <span className="size-1 rounded-full bg-input" aria-hidden="true" />
              <ProfilePlaque value={style.plaque.value} title={style.plaque.title} />
            </>
          ) : null}
          {joinedLabel ? (
            <>
              <span className="size-1 rounded-full bg-input" aria-hidden="true" />
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {joinedLabel}
              </span>
            </>
          ) : null}
        </div>

        {bio ? (
          <p className="mt-3 max-w-2xl break-words text-[0.92rem] leading-relaxed text-foreground/85 text-pretty">
            {bio}
          </p>
        ) : isSelf ? (
          <p className="mt-3 text-[0.92rem] text-muted-foreground">
            Henüz durum cümlesi yok.{" "}
            <Link href="/ayarlar?bolum=profil" className="font-medium text-primary hover:underline">
              Bir şeyler yaz
            </Link>
          </p>
        ) : null}

        {stats.length > 0 ? (
          <ul className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9rem]">
            {stats.map((stat, index) => {
              const content = (
                <span className="inline-flex items-baseline gap-1">
                  {stat.label === "puan" ? (
                    <Star className="size-3.5 self-center fill-current text-mikan" aria-hidden="true" />
                  ) : null}
                  <span className="font-semibold tabular-nums text-foreground">{stat.value}</span>
                  <span className="text-muted-foreground">{stat.label}</span>
                </span>
              );
              return (
                <li key={stat.label} className="inline-flex items-center gap-2">
                  {index > 0 ? (
                    <span className="size-1 rounded-full bg-input" aria-hidden="true" />
                  ) : null}
                  {stat.href ? (
                    <Link
                      href={stat.href}
                      className="press rounded-md hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}


      </div>
    </section>
  );
}
