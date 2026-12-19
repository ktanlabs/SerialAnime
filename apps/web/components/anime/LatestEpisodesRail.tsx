import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { RailScroller } from "@/components/ui/RailScroller";
import type { RecentEpisodeData } from "@/lib/catalog/catalog";

/**
 * "Son eklenen bölümler" rafı.
 *
 * Yalnızca liste çizer; bölüm başlığını ana sayfa bloğu verir. Kapak geniş
 * yarıçaplıdır, bölüm numarası cam kapsüldedir; hover'da kapsül oynat belirir.
 * Yayın tarihi sunucu saat diliminden bağımsız, gün farkına dayalı biçimlenir.
 */
export function LatestEpisodesRail({ items }: { items: RecentEpisodeData[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-surface border border-dashed bg-card/50 p-4 text-sm text-muted-foreground">
        Henüz yayınlanmış bölüm kaydı yok.
      </p>
    );
  }

  return (
    <RailScroller
      label="Son eklenen bölümler"
      className=""
    >
      {items.map((item) => (
        <li key={`${item.animeId}-${item.episode}`} className="w-[16.5rem] shrink-0 sm:w-[18.5rem]">
          <Link href={`/anime/${item.slug}/bolum/${item.episode}`} className="press group flex flex-col gap-2.5">
            <span
              className="poster-shine relative block aspect-video overflow-hidden rounded-surface bg-muted shadow-surface"
              style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
            >
              {item.coverUrl ? (
                <Image
                  src={item.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  referrerPolicy="no-referrer"
                  sizes="(min-width: 640px) 296px, 264px"
                  className="object-cover object-[center_24%] transition-transform duration-[650ms] ease-out group-hover:scale-[1.06]"
                />
              ) : null}
              <span className="cinema-scrim-card pointer-events-none absolute inset-0" aria-hidden="true" />
              <span className="absolute bottom-2 left-2.5 text-[0.72rem] font-bold tabular-nums text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
                {item.episode}. bölüm
              </span>
              <span
                className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                aria-hidden="true"
              >
                <span className="grid size-10 place-items-center rounded-full bg-white/95 text-black shadow-lg">
                  <Play className="size-4 translate-x-px fill-current" />
                </span>
              </span>
            </span>

            <span className="min-w-0 px-0.5">
              <span className="line-clamp-1 text-[0.9375rem] font-semibold tracking-[-0.015em]">
                {item.title}
              </span>
              <span className="mt-1 block text-[0.8125rem] font-medium text-muted-foreground">
                <time dateTime={item.airedAt}>{formatAired(item.airedAt)}</time> yayınlandı
              </span>
            </span>
          </Link>
        </li>
      ))}
    </RailScroller>
  );
}

/** Sunucu saat diliminden bağımsız, gün farkına dayalı kısa etiket. */
function formatAired(iso: string): string {
  const aired = new Date(iso);
  if (Number.isNaN(aired.getTime())) return "Yeni bölüm";

  const dayMs = 86_400_000;
  const days = Math.floor((Date.now() - aired.getTime()) / dayMs);
  if (days <= 0) return "Bugün";
  if (days === 1) return "Dün";
  if (days < 7) return `${days} gün önce`;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" }).format(aired);
}
