import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, Ban, CalendarDays, ExternalLink, Lock, PenLine } from "lucide-react";
import { cn } from "@/lib/core/cn";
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
 * Profil başlığı — yayın platformu afişi gibi.
 *
 * Kapak tam genişlikte akar ve alt kenarı sayfa zeminine karışır; avatar bu geçişin
 * üstüne biner. Ad büyük ve sıkı, künye tek satır, sayılar kutu değil düz bir şerit.
 * Kart çerçevesi yok: hiyerarşiyi kapak, tipografi ve boşluk kurar.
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
    <section aria-label="Profil bilgileri" className="overflow-hidden rounded-2xl">
      <div
        className={cn(
          "relative h-36 overflow-hidden sm:h-52",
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
          <div className="absolute inset-0 bg-muted" aria-hidden="true" />
        ) : null}
        <div className="absolute inset-0 hero-scrim" aria-hidden="true" />
        {style.effectClass ? (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 overflow-hidden",
              style.effectClass,
            )}
          />
        ) : null}
      </div>

      <div className="relative px-4 pb-5 sm:px-6">
        <div className="flex items-end justify-between gap-3">
          <span className="relative -mt-14 shrink-0 sm:-mt-16">
            <AvatarFrame value={style.frameValue ?? ""} />
            <span
              className={cn(
                "relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-background bg-muted text-2xl font-semibold text-muted-foreground sm:size-28",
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

          <div className="flex shrink-0 items-center gap-2 pb-1">
            {presence}
            {isSelf ? (
              <Link
                href="/ayarlar?bolum=profil"
                className="press grid size-10 place-items-center rounded-lg bg-background/70 text-foreground backdrop-blur hover:bg-muted sm:hidden"
                aria-label="Profili düzenle"
              >
                <PenLine className="size-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-3 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1
              className={cn(
                "min-w-0 max-w-full break-words text-[1.75rem] leading-[1.08] font-semibold tracking-[-0.04em] sm:text-[2.15rem]",
                style.nameClass,
                style.nameFontClass,
              )}
            >
              {name}
            </h1>
            {roleLabel ? (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.68rem] font-medium",
                  roleLabel === "Kurucu"
                    ? "bg-mikan/15 text-mikan-ink"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <BadgeCheck className="size-3" aria-hidden="true" />
                {roleLabel}
              </span>
            ) : null}
            {banned ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-destructive/12 px-1.5 py-0.5 text-[0.68rem] font-semibold text-destructive">
                <Ban className="size-3" aria-hidden="true" />
                Yasaklı
              </span>
            ) : null}
            {isPrivate ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[0.68rem] font-medium text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                Gizli
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.82rem] text-muted-foreground">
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
              <Link
                href="/ayarlar?bolum=profil"
                className="font-medium text-primary hover:underline"
              >
                Bir şeyler yaz
              </Link>
            </p>
          ) : null}
        </div>

        {stats.length > 0 ? (
          <ul className="mt-5 flex flex-wrap items-baseline gap-x-7 gap-y-2">
            {stats.map((stat) => {
              const content = (
                <>
                  <span className="text-[1.15rem] leading-none font-semibold tabular-nums">
                    {stat.value}
                  </span>
                  <span className="text-[0.8rem] text-muted-foreground">{stat.label}</span>
                </>
              );
              return (
                <li key={stat.label}>
                  {stat.href ? (
                    <Link
                      href={stat.href}
                      className="press inline-flex items-baseline gap-1.5 rounded-md hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="flex items-baseline gap-1.5">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {actions ? (
            <div className="flex w-full flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
              {actions}
            </div>
          ) : isSelf ? (
            <>
              <Link
                href="/ayarlar?bolum=profil"
                className="press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:flex-none"
              >
                <PenLine className="size-4" aria-hidden="true" />
                Profili düzenle
              </Link>
              <Link
                href={`/u/${handle}`}
                className="press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-muted/60 px-4 text-sm font-medium text-foreground hover:bg-muted sm:flex-none"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                Herkese açık
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
