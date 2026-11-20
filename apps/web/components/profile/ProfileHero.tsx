import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, Ban, CalendarDays, ExternalLink, Lock, PenLine } from "lucide-react";
import { cn } from "@/lib/core/cn";
import type { ProfileStyle } from "@/lib/profile/styles";
import { AvatarFrame, ProfilePlaque } from "@/components/profile/AvatarFrame";

interface ProfileStat {
  value: ReactNode;
  label: string;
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
 * Profil başlığı — mobil önce.
 *
 * Telefonda: kapak → üst üste binen avatar → ad/kullanıcı adı → tek satır sayılar
 * → tam genişlik eylemler. Masaüstünde eylemler sağ üste taşınır.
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
    <section
      aria-label="Profil bilgileri"
      className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10"
    >
      <div
        className={cn(
          "relative h-20 overflow-hidden sm:h-28",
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
        <div className="absolute inset-0 gradient-veil opacity-60" aria-hidden="true" />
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

      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <div className="flex items-end justify-between gap-3">
          <span className="relative -mt-8 shrink-0 sm:-mt-12">
            <AvatarFrame value={style.frameValue ?? ""} />
            <span
              className={cn(
                "relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-card bg-muted text-2xl font-semibold text-muted-foreground sm:size-24",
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
                className="press grid size-10 place-items-center rounded-lg bg-muted text-foreground hover:bg-secondary sm:hidden"
                aria-label="Profili düzenle"
              >
                <PenLine className="size-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1
              className={cn(
                "min-w-0 max-w-full break-words text-[1.4rem] leading-tight font-semibold tracking-[-0.03em] sm:text-2xl",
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

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] text-muted-foreground">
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
            <p className="mt-2.5 break-words text-[0.9rem] leading-relaxed text-foreground/90">
              {bio}
            </p>
          ) : isSelf ? (
            <p className="mt-2.5 text-[0.9rem] text-muted-foreground">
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
          <dl className="mt-4 grid grid-cols-3 divide-x divide-border rounded-xl bg-muted/50 py-2.5">
            {stats.map((stat) => (
              <div key={stat.label} className="px-2 text-center">
                <dd className="text-[1.05rem] font-semibold leading-none tabular-nums">
                  {stat.value}
                </dd>
                <dt className="mt-1 text-[0.7rem] text-muted-foreground">{stat.label}</dt>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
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
                className="press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-muted px-4 text-sm font-medium text-foreground hover:bg-secondary sm:flex-none"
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
