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
      <p className="rounded-2xl border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
        Henüz yayınlanmış bölüm kaydı yok.
      </p>
    );
  }

  return (
    <RailScroller
      label="Son eklenen bölümler"
      className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      {items.map((item) => (
        <li key={`${item.animeId}-${item.episode}`} className="w-[16.5rem] shrink-0 sm:w-[18.5rem]">
          <Link href={`/anime/${item.slug}/bolum/${item.episode}`} className="press group flex flex-col gap-2.5">
            <span
              className="poster-shine relative block aspect-video overflow-hidden rounded-2xl bg-muted shadow-[0_20px_40px_-26px_rgba(0,0,0,0.85)]"
              style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
            >
              {item.coverUrl ? (
                <Image
                  src={item.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="(min-width: 640px) 296px, 264px"
                  className="object-cover object-[center_24%] transition-transform duration-[650ms] ease-out group-hover:scale-[1.06]"
                />
              ) : null}
              <span
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                aria-hidden="true"
              />
              <span className="absolute left-2.5 top-2.5 inline-flex h-6 items-center rounded-full bg-black/55 px-2 text-[0.66rem] font-bold tabular-nums text-white ring-1 ring-white/15 backdrop-blur-md">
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
              <span className="line-clamp-1 text-[0.86rem] font-semibold tracking-[-0.015em]">
                {item.title}
              </span>
              <span className="mt-1 block text-[0.7rem] font-medium text-muted-foreground">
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
