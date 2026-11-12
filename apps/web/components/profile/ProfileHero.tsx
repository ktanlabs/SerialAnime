import Link from "next/link";
import { ExternalLink, PenLine } from "lucide-react";
import { cn } from "@/lib/core/cn";
import type { ProfileStyle } from "@/lib/profile/styles";

interface ProfileHeroProps {
  name: string;
  handle: string;
  image: string | null;
  bio: string | null;
  style: ProfileStyle;
  isPrivate: boolean;
}

/**
 * Profil başlığı: kapak, çerçeveli avatar, isim efekti, durum cümlesi ve hızlı eylemler.
 * Sunucu bileşenidir; tüm veriler sayfadan gelir.
 */
export function ProfileHero({ name, handle, image, bio, style, isPrivate }: ProfileHeroProps) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr") || "S";

  return (
    <section
      aria-label="Profil bilgileri"
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card"
    >
      <div
        className="relative h-28 sm:h-36"
        style={style.cover ? { background: style.cover } : undefined}
      >
        {!style.cover ? (
          <div className="accent-gradient absolute inset-0 opacity-90" aria-hidden="true" />
        ) : null}
        <span
          className="absolute inset-0 opacity-40 mix-blend-soft-light"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgb(255 255 255 / 0.55), transparent 45%), radial-gradient(circle at 80% 0%, rgb(255 255 255 / 0.35), transparent 40%)",
          }}
          aria-hidden="true"
        />
        <span className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-surface/80 to-transparent" aria-hidden="true" />
      </div>

      <div className="px-4 pb-5 sm:px-6">
        <div className="-mt-12 flex flex-wrap items-end gap-x-4 gap-y-3 sm:-mt-14">
          <span
            className={cn(
              "grid size-[5.5rem] shrink-0 place-items-center overflow-hidden rounded-full border-4 border-surface bg-surface-2 font-display text-2xl font-bold text-accent sm:size-24",
              style.frameClass,
            )}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- avatar boyutu sabit, optimizasyon gereksiz
              <img src={image} alt="" className="size-full object-cover" />
            ) : (
              <span className="accent-gradient grid size-full place-items-center text-accent-fg">{initial}</span>
            )}
          </span>

          <div className="min-w-0 flex-1 pb-1">
            <h1
              className={cn(
                "truncate font-display text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl",
                style.nameClass,
              )}
            >
              {name}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className="truncate">@{handle}</span>
              {isPrivate ? (
                <span className="inline-flex items-center rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold">
                  Gizli hesap
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 pb-1">
            <Link
              href="/ayarlar?bolum=profil"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
            >
              <PenLine className="size-3.5" aria-hidden="true" />
              Düzenle
            </Link>
            <Link
              href={`/u/${handle}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/15"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Herkese açık
            </Link>
          </div>
        </div>

        <p className="mt-4 break-words text-[0.95rem] leading-relaxed text-fg/90">
          {bio ? (
            bio
          ) : (
            <span className="text-muted">
              Henüz durum cümlesi yok.{" "}
              <Link href="/ayarlar?bolum=profil" className="font-semibold text-accent hover:underline">
                Bir şeyler yaz
              </Link>
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
