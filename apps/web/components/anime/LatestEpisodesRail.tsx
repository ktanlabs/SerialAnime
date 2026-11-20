import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import type { RecentEpisodeData } from "@/lib/catalog/catalog";

/**
 * "Son eklenen bölümler" rafı.
 *
 * Yalnızca liste çizer; bölüm başlığını ve numaralamayı ana sayfa bloğu verir
 * (tek `h2` kalsın diye). Kartın tamamı bölüm sayfasına gider, hover'da
 * oynatma simgesi belirir. Yayın tarihi istemci tarafında biçimlenir.
 */
export function LatestEpisodesRail({ items }: { items: RecentEpisodeData[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
        Henüz yayınlanmış bölüm kaydı yok.
      </p>
    );
  }

  return (
    <ul className="rail pb-1">
      {items.map((item) => (
        <li key={`${item.animeId}-${item.episode}`} className="w-[15rem] shrink-0 sm:w-[16.5rem]">
          <Link
            href={`/anime/${item.slug}/bolum/${item.episode}`}
            className="press group flex flex-col gap-2"
          >
            <span
              className="relative block aspect-video overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10"
              style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
            >
              {item.coverUrl ? (
                <Image
                  src={item.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="(min-width: 640px) 264px, 240px"
                  className="object-cover object-[center_24%] transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              ) : null}
              <span
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"
                aria-hidden="true"
              />
              <span className="absolute left-2 top-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[0.68rem] font-semibold tabular-nums text-foreground backdrop-blur-sm">
                {item.episode}. bölüm
              </span>
              <span
                className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                aria-hidden="true"
              >
                <span className="grid size-10 place-items-center rounded-full bg-white/90 text-black shadow-md">
                  <Play className="size-4 fill-current" />
                </span>
              </span>
            </span>

            <span className="min-w-0">
              <span className="line-clamp-1 text-[0.86rem] font-medium">{item.title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                <time dateTime={item.airedAt}>{formatAired(item.airedAt)}</time> yayınlandı
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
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
