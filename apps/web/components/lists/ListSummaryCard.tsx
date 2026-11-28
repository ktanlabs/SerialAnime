import Link from "next/link";
import { ArrowUpRight, Globe, ListVideo, Lock } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug } from "@serialanime/shared";
import type { ListSummary } from "@/lib/library/lists";

const DAY_MS = 86_400_000;

/**
 * Listenin son güncellenme zamanı — kartta tek satır yer kaplar.
 * Bir haftadan eskisi mutlak tarihe döner; "37 hafta önce" okunmaz.
 */
export function updatedLabel(iso: string): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const days = Math.floor((Date.now() - time) / DAY_MS);
  if (days <= 0) return "Bugün güncellendi";
  if (days === 1) return "Dün güncellendi";
  if (days < 7) return `${days} gün önce güncellendi`;
  if (days < 30) return `${Math.floor(days / 7)} hafta önce güncellendi`;
  return `Son güncelleme ${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" }).format(time)}`;
}

/**
 * Liste kartı — kapağı olan bir yayın listesi gibi.
 *
 * Üstte listenin ilk birkaç afişi yan yana (yoksa boş bir şerit), üzerinde
 * görünürlük ve anime sayısı; altta ad, açıklama ve güncelleme zamanı.
 * Boş liste "başarısız" gibi görünmez: kartın kendisi anime eklemeye çağırır.
 */
export function ListSummaryCard({ list }: { list: ListSummary }) {
  const isPrivate = list.visibility === "private";
  const covers = list.covers ?? [];
  const isEmpty = list.itemCount === 0;
  const description = list.description?.trim();

  return (
    <Link
      href={`/liste/${buildIdSlug(list.name, list.id)}`}
      className="press glass-card group relative flex h-full min-w-0 flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <span aria-hidden="true" className="relative block h-24 overflow-hidden bg-foreground/6 sm:h-28">
        {covers.length > 0 ? (
          <span className="flex h-full gap-px">
            {covers.map((cover) => (
              <span
                key={cover.id}
                className="relative h-full flex-1 overflow-hidden bg-muted"
                style={cover.coverColor ? { backgroundColor: cover.coverColor } : undefined}
              >
                {cover.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- kart önizlemesi 2–3 küçük afiş; next/image yerine hafif img
                  <img
                    src={cover.coverUrl}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover object-top opacity-90 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                  />
                ) : null}
              </span>
            ))}
          </span>
        ) : (
          <span className="grid h-full place-items-center text-muted-foreground/70">
            <ListVideo className="size-6" />
          </span>
        )}

        <span className="absolute inset-0 bg-gradient-to-t from-card/90 via-card/20 to-transparent" />

        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-[0.65rem] font-semibold text-foreground shadow-sm ring-1 ring-foreground/10 backdrop-blur-sm">
          {isPrivate ? <Lock className="size-3" /> : <Globe className="size-3" />}
          {isPrivate ? "Yalnızca ben" : LIST_VISIBILITY_LABELS.public}
        </span>

        <span className="absolute bottom-2 left-2 inline-flex items-center rounded-full bg-foreground px-2 py-0.5 text-[0.65rem] font-bold tabular-nums text-background">
          {isEmpty ? "Boş liste" : `${list.itemCount} anime`}
        </span>
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1.5 px-3.5 pb-3 pt-2.5">
        <span className="flex items-start gap-2">
          <span className="line-clamp-2 min-w-0 flex-1 text-[0.98rem] font-semibold leading-snug text-foreground">
            {list.name}
          </span>
          <ArrowUpRight
            className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
            aria-hidden="true"
          />
        </span>

        <span className="line-clamp-2 min-h-[2.25rem] text-[0.78rem] leading-relaxed text-muted-foreground">
          {description || (isEmpty ? "Henüz anime yok — aç ve ilkini ekle." : "Bu listeye açıklama eklenmedi.")}
        </span>

        <span className="mt-auto flex items-center justify-between gap-2 pt-1 text-[0.68rem] font-medium text-muted-foreground">
          <span className="truncate">{updatedLabel(list.updatedAt)}</span>
          {isEmpty ? (
            <span className="shrink-0 font-semibold text-primary">Anime ekle</span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}
