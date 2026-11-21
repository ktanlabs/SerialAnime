import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Trend } from "@/lib/community/posts";

/**
 * Geniş ekranda akışın sağında duran editoryal panel.
 *
 * Kart kutusu ve renkli ikon kutuları yok: iki blok ince kurallarla ayrılır, sıra
 * numarası gerçek sıradır. Renk yalnızca numara ve bağlantı vurgusunda kullanılır;
 * böylece panel akışın önüne geçmez.
 */
export function CommunitySidebar({ trends }: { trends: Trend[] }) {
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-[calc(var(--header-h)+1.25rem)] flex flex-col gap-7">
        <section aria-label="Gündem" className="flex flex-col gap-2">
          <header className="flex items-baseline gap-2.5">
            <span
              aria-hidden="true"
              className="text-[0.72rem] font-semibold tabular-nums tracking-[0.06em] text-primary"
            >
              01
            </span>
            <h2 className="text-sm font-semibold tracking-[-0.01em]">Gündem</h2>
            <span className="ml-auto text-xs text-muted-foreground">son 3 gün</span>
          </header>

          {trends.length === 0 ? (
            <p className="border-y border-border py-4 text-sm leading-relaxed text-muted-foreground">
              Henüz etiketli gönderi yok. Bir gönderide{" "}
              <span className="font-semibold text-primary">#etiket</span> kullan, burada listelensin.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border border-y border-border">
              {trends.map((trend, index) => (
                <li key={trend.tag}>
                  <Link
                    href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`}
                    className="press flex items-baseline gap-3 py-2.5 transition-colors hover:text-primary"
                  >
                    <span className="w-4 shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">#{trend.tag}</span>
                      <span className="block text-xs text-muted-foreground">{trend.count} gönderi</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Topluluk kuralları" className="flex flex-col gap-2">
          <header className="flex items-baseline gap-2.5">
            <span
              aria-hidden="true"
              className="text-[0.72rem] font-semibold tabular-nums tracking-[0.06em] text-mikan"
            >
              02
            </span>
            <h2 className="text-sm font-semibold tracking-[-0.01em]">Topluluk kuralları</h2>
          </header>
          <p className="border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
            Spoiler verirken etiketle, tartışmayı kişiselleştirme. Kuralların tamamı kısa bir
            sayfada.
          </p>
          <Link
            href="/topluluk-kurallari"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Kuralları oku
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>

        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
          SerialAnime topluluğu · herkese açık akış
        </p>
      </div>
    </aside>
  );
}
