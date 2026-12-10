import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GENRE_LABELS, labelOf } from "@serialanime/shared";
import type { GenreShelfData } from "@/lib/catalog/catalog";

/**
 * "Türlere göre keşfet" — katalogdaki gerçek tür dağılımı.
 *
 * Her kutu tek bir türe gider ve arkasında o türün en popüler afişi durur; sayı
 * katalogdaki kayıt adedidir. Görsel karartılır, metin her zaman beyaz kalır:
 * kapak ne kadar parlak olursa olsun başlık okunur.
 */
export function GenreShelf({ items }: { items: GenreShelfData[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-surface border bg-card p-4 text-sm text-muted-foreground shadow-surface">
        Türler, kataloğa yapım eklendikçe burada listelenir.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
      {items.map((item) => {
        const label = labelOf(GENRE_LABELS, item.genre) ?? item.genre;
        return (
          <li key={item.genre} className="min-w-0">
            <Link
              href={`/anime?tur=${encodeURIComponent(item.genre)}`}
              className="group relative flex h-full min-h-[6.75rem] flex-col justify-end overflow-hidden rounded-surface border bg-[oklch(0.24_0.02_300)] p-3.5 text-white transition-transform duration-200 active:scale-[0.99] sm:min-h-[7.75rem]"
              style={item.coverColor ? { backgroundColor: item.coverColor } : undefined}
            >
              {item.coverUrl ? (
                <Image
                  src={item.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
                  className="object-cover object-[center_22%] transition-transform duration-[700ms] ease-out group-hover:scale-[1.05]"
                />
              ) : null}
              <span aria-hidden="true" className="absolute inset-0 bg-black/55" />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(to_top,oklch(0_0_0/0.55)_0%,transparent_100%)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-5 -top-5 size-16 rounded-full bg-white/10 blur-lg"
              />

              <span className="relative flex items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[0.9375rem] font-bold leading-tight tracking-[-0.02em]">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-[0.6875rem] font-medium tabular-nums text-white/70">
                    {item.count} yapım
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-white/60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
