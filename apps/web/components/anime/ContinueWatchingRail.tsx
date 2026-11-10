import Link from "next/link";
import Image from "next/image";
import type { ContinueWatchingItem } from "@/lib/library/continue-watching";

function formatWatchTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`;
}

/** Ana sayfa rafı: yarıda bırakılan bölümler, kapak + ilerleme çubuğu + kaldığın saniye ile. */
export function ContinueWatchingRail({ items }: { items: ContinueWatchingItem[] }) {
  return (
    <section aria-label="Kaldığın yerden devam et">
      <h2 className="font-display text-xl font-semibold">Kaldığın yerden devam et</h2>
      {items.length === 0 ? (
        <p className="mt-3 rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Bir bölümü yarıda bıraktığında burada seni bekleyecek.
        </p>
      ) : (
        <ul className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item) => (
            <li key={item.id} className="w-36 shrink-0 snap-start sm:w-40">
              <Link href={`/anime/${item.slug}/bolum/${item.episodeNumber}`} className="block">
                <span
                  className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-surface-2"
                  style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
                >
                  {item.coverUrl ? (
                    <Image src={item.coverUrl} alt="" fill unoptimized sizes="160px" className="object-cover" />
                  ) : null}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-6 text-xs font-semibold text-white">
                    {item.episodeNumber}. bölüm
                  </span>
                  {item.percent > 0 ? (
                    <span className="absolute inset-x-0 bottom-0 block h-1 bg-white/25">
                      <span className="block h-full bg-accent" style={{ width: `${item.percent}%` }} />
                    </span>
                  ) : null}
                </span>
                <span className="mt-1.5 line-clamp-2 block text-sm font-semibold leading-tight">{item.title}</span>
                <span className="mt-0.5 block text-xs tabular-nums text-muted">
                  Kaldığın yer: {formatWatchTime(item.positionSec)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
