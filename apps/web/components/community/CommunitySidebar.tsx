import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Trend } from "@/lib/community/posts";

/**
 * Geniş ekranda akışın sağında duran editoryal panel.
 *
 * Akışla aynı dil: kart yok, iki yüzey ve ince ayraçlar. Sıra numarası kaldırıldı —
 * gündem listesi zaten sıralı, numarayı tekrar yazmak gürültüydü.
 */
export function CommunitySidebar({ trends }: { trends: Trend[] }) {
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-[calc(var(--header-h)+1.25rem)] flex flex-col gap-4">
        <section aria-label="Gündem" className="rounded-xl bg-card p-4">
          <header className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">Gündem</h2>
            <span className="text-xs text-muted-foreground">son 3 gün</span>
          </header>

          {trends.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Henüz etiketli gönderi yok. Bir gönderide{" "}
              <span className="font-semibold text-primary">#etiket</span> kullan, burada listelensin.
            </p>
          ) : (
            <ol className="mt-1 flex flex-col divide-y divide-border/60">
              {trends.map((trend) => (
                <li key={trend.tag}>
                  <Link
                    href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`}
                    className="press flex items-baseline justify-between gap-3 py-2.5 transition-colors hover:text-primary"
                  >
                    <span className="min-w-0 truncate text-sm font-semibold">#{trend.tag}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {trend.count}
                      <span className="sr-only"> gönderi</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-label="Topluluk kuralları" className="rounded-xl bg-card p-4">
          <h2 className="text-sm font-semibold tracking-[-0.01em]">Topluluk kuralları</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Spoiler verirken etiketle, tartışmayı kişiselleştirme. Kuralların tamamı kısa bir sayfada.
          </p>
          <Link
            href="/topluluk-kurallari"
            className="press mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Kuralları oku
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>

        <p className="px-1 text-xs text-muted-foreground">
          SerialAnime topluluğu · herkese açık akış
        </p>
      </div>
    </aside>
  );
}
