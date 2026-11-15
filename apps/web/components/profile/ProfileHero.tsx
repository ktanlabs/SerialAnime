import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, CalendarDays, ExternalLink, Lock, PenLine } from "lucide-react";
import { cn } from "@/lib/core/cn";
import type { ProfileStyle } from "@/lib/profile/styles";
import { AvatarFrame, BadgeFlair, ProfilePlaque } from "@/components/profile/AvatarFrame";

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
}

/**
 * Profil başlığı.
 *
 * Kimlik solda, eylemler sağda, sayılar tek çizgiyle ayrılmış satırda. Kullanıcının
 * satın aldığı banner/çerçeve stilleri korunur ama arayüz süsü (ışık, rozet dolgusu)
 * eklenmez: profil sahibinin görseli tek odak olarak kalır.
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
}: ProfileHeroProps) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr") || "S";
  const avatar = style.avatar ?? image;

  return (
    <section
      aria-label="Profil bilgileri"
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface"
    >
      <div
        className={cn("relative h-24 overflow-hidden sm:h-32", style.bannerClass || style.backgroundClass)}
        style={
          !style.bannerClass && !style.backgroundClass
            ? style.cover
              ? { background: style.cover }
              : undefined
            : undefined
        }
      >
        {!style.bannerClass && !style.backgroundClass && !style.cover ? (
          <div className="absolute inset-0 bg-surface-2" aria-hidden="true" />
        ) : null}
        {style.effectClass ? (
          <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", style.effectClass)} />
        ) : null}
      </div>

      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <div className="-mt-9 flex flex-wrap items-end gap-x-4 gap-y-2 sm:-mt-12">
          <span className="relative shrink-0">
            <AvatarFrame value={style.frameValue ?? ""} />
            <span
              className={cn(
                "relative grid size-18 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-surface bg-surface-2 text-2xl font-semibold text-muted-foreground sm:size-24",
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

          <div className="min-w-0 flex-1 pb-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1
                className={cn(
                  "min-w-0 max-w-full break-words text-xl leading-tight font-semibold tracking-[-0.02em] sm:text-2xl",
                  style.nameClass,
                  style.nameFontClass,
                )}
              >
                {name}
              </h1>
              {style.flair ? <BadgeFlair value={style.flair} className="mb-0.5" /> : null}
              {roleLabel ? (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-[0.375rem] px-1.5 py-0.5 text-[0.68rem] font-medium",
                    roleLabel === "Kurucu" ? "bg-mikan/15 text-mikan" : "bg-surface-2 text-muted-foreground",
                  )}
                >
                  <BadgeCheck className="size-3" aria-hidden="true" />
                  {roleLabel}
                </span>
              ) : null}
              {isPrivate ? (
                <span className="inline-flex items-center gap-1 rounded-[0.375rem] bg-surface-2 px-1.5 py-0.5 text-[0.68rem] font-medium text-muted-foreground">
                  <Lock className="size-3" aria-hidden="true" />
                  Gizli
                </span>
              ) : null}
              {presence}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="truncate">@{handle}</span>
              {style.plaque ? (
                <>
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  <ProfilePlaque value={style.plaque.value} title={style.plaque.title} />
                </>
              ) : null}
              {joinedLabel ? (
                <>
                  <span className="size-1 rounded-full bg-line-strong" aria-hidden="true" />
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {joinedLabel}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 pb-0.5 sm:w-auto">
            {actions ? (
              actions
            ) : isSelf ? (
              <>
                <Link
                  href="/ayarlar?bolum=profil"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-field)] bg-accent px-3.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
                >
                  <PenLine className="size-4" aria-hidden="true" />
                  Profili düzenle
                </Link>
                <Link
                  href={`/u/${handle}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-field)] border border-line px-3.5 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Herkese açık
                </Link>
              </>
            ) : null}
          </div>
        </div>

        {bio ? <p className="mt-3 max-w-2xl break-words text-sm leading-relaxed text-fg/90">{bio}</p> : null}
        {!bio && isSelf ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Henüz durum cümlesi yok.{" "}
            <Link href="/ayarlar?bolum=profil" className="font-medium text-accent hover:underline">
              Bir şeyler yaz
            </Link>
          </p>
        ) : null}

        {stats.length > 0 ? (
          <dl className="mt-4 flex divide-x divide-line border-t border-line pt-3">
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-0 pr-5 pl-0 first:pl-0 [&:not(:first-child)]:pl-5">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-base font-semibold tabular-nums leading-none">{stat.value}</dd>
                <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
