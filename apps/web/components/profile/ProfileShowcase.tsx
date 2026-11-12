import Image from "next/image";
import Link from "next/link";
import { PenLine } from "lucide-react";
import { cn } from "@/lib/core/cn";
import type { ProfileStyle } from "@/lib/profile/styles";

interface ProfileShowcaseProps {
  name: string;
  handle: string;
  image: string | null;
  bio: string | null;
  style: ProfileStyle;
}

/** Profil üst kartı: kapak gradyanı, çerçeveli avatar, isim efekti ve durum cümlesi. */
export function ProfileShowcase({ name, handle, image, bio, style }: ProfileShowcaseProps) {
  const initial = name.trim().charAt(0).toLocaleUpperCase("tr") || "S";

  return (
    <section
      aria-label="Profil vitrini"
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm"
    >
      <div
        className="relative h-20 sm:h-24"
        style={style.cover ? { background: style.cover } : undefined}
      >
        {!style.cover ? <div className="accent-gradient absolute inset-0 opacity-90" aria-hidden="true" /> : null}
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 sm:flex-row sm:items-end sm:gap-4 sm:px-5">
        <span
          className={cn(
            "-mt-9 grid size-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-full bg-surface text-2xl font-bold sm:-mt-10",
            style.frameClass,
          )}
        >
          {image ? (
            <Image src={image} alt="" width={72} height={72} className="size-full object-cover" unoptimized />
          ) : (
            <span className="accent-gradient grid size-full place-items-center font-display text-accent-fg">{initial}</span>
          )}
        </span>

        <div className="min-w-0 flex-1 sm:pb-1">
          <p className={cn("truncate font-display text-lg font-bold tracking-tight sm:text-xl", style.nameClass)}>{name}</p>
          <p className="truncate text-sm text-muted">@{handle}</p>
        </div>

        <Link
          href="/ayarlar#profil"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-line px-3.5 text-sm font-semibold text-muted transition-colors hover:border-accent/40 hover:text-accent sm:self-auto"
        >
          <PenLine className="size-3.5" aria-hidden="true" />
          Düzenle
        </Link>
      </div>

      <p className="border-t border-line px-4 py-3 text-sm text-muted sm:px-5">
        {bio ? bio : "Durum cümlesi boş. Ayarlar → Profil bölümünden ekleyebilirsin."}
      </p>
    </section>
  );
}
