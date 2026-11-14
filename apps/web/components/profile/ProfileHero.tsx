import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, CalendarDays, ExternalLink, Lock, PenLine, Sparkles } from "lucide-react";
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
 * Profil sahnesi: hareketli banner, katmanlı avatar, isim ve kısa istatistik şeridi.
 * Tek bir görsel odak (avatar) etrafında sakin bir hiyerarşi kurar; süsler kullanıcıya aittir.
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
      className="overflow-hidden rounded-[var(--radius-sheet)] border border-line bg-surface shadow-card"
    >
      <div
        className={cn("relative h-40 overflow-hidden sm:h-56", style.bannerClass || style.backgroundClass)}
        style={
          !style.bannerClass && !style.backgroundClass
            ? style.cover
              ? { background: style.cover }
              : undefined
            : undefined
        }
      >
        {!style.bannerClass && !style.backgroundClass && !style.cover ? (
          <div className="accent-gradient absolute inset-0 opacity-95" aria-hidden="true" />
        ) : null}
        {style.effectClass ? <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", style.effectClass)} /> : null}
        <span
          className="absolute inset-0 opacity-50 mix-blend-soft-light"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 15%, rgb(255 255 255 / 0.55), transparent 42%), radial-gradient(circle at 82% 0%, rgb(255 255 255 / 0.3), transparent 38%)",
          }}
          aria-hidden="true"
        />
        <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-surface/85 to-transparent" aria-hidden="true" />
        <span className="absolute right-4 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm">
          <Sparkles className="size-3" aria-hidden="true" />
          Profil
        </span>
      </div>

      <div className="px-4 pb-5 sm:px-6 sm:pb-7">
        <div className="-mt-14 flex flex-wrap items-end gap-x-4 gap-y-3 sm:-mt-20">
          <span className="relative shrink-0">
            <AvatarFrame value={style.frameValue ?? ""} />
            <span
              className={cn(
                "relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-surface bg-surface-2 font-display text-3xl font-bold text-accent shadow-card sm:size-32",
                style.frameClass,
              )}
            >
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- avatar boyutu sabit
                <img src={avatar} alt="" className="size-full object-cover" />
              ) : (
                <span className="accent-gradient grid size-full place-items-center text-accent-fg">{initial}</span>
              )}
            </span>
          </span>

          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <h1
                className={cn(
                  "min-w-0 max-w-full break-words font-display text-[1.65rem] font-bold leading-tight tracking-[-0.03em] sm:text-[2.1rem]",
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
                    "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-wide",
                    roleLabel === "Kurucu"
                      ? "border-mikan/40 bg-mikan/12 text-mikan"
                      : "border-accent/35 bg-accent-soft text-accent",
                  )}
                >
                  <BadgeCheck className="size-3.5" aria-hidden="true" />
                  {roleLabel}
                </span>
              ) : null}
              {presence}
              {isPrivate ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">
                  <Lock className="size-3" aria-hidden="true" />
                  Gizli
                </span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted">
              {style.plaque ? <ProfilePlaque value={style.plaque.value} title={style.plaque.title} /> : null}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className="truncate">@{handle}</span>
              {joinedLabel ? (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  {joinedLabel}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 pb-1 sm:w-auto">
            {actions ? (
              actions
            ) : isSelf ? (
              <>
                <Link
                  href="/ayarlar?bolum=profil"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-accent-fg shadow-sm transition-opacity hover:opacity-95"
                >
                  <PenLine className="size-4" aria-hidden="true" />
                  Profili düzenle
                </Link>
                <Link
                  href={`/u/${handle}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Herkese açık
                </Link>
              </>
            ) : null}
          </div>
        </div>

        <p className="mt-4 max-w-2xl break-words text-[0.95rem] leading-relaxed text-fg/90">
          {bio ? (
            bio
          ) : (
            <span className="text-muted">
              Henüz durum cümlesi yok.{" "}
              {isSelf ? (
                <Link href="/ayarlar?bolum=profil" className="font-semibold text-accent hover:underline">
                  Bir şeyler yaz
                </Link>
              ) : null}
            </span>
          )}
        </p>

        {stats.length > 0 ? (
          <dl
            className={cn(
              "mt-4 grid divide-x divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2/50",
              stats.length === 2 ? "grid-cols-2" : "grid-cols-3",
            )}
          >
            {stats.map((stat) => (
              <div key={stat.label} className="px-2 py-2.5 text-center">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-display text-lg font-bold tabular-nums leading-none">{stat.value}</dd>
                <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted">{stat.label}</p>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
