import Link from "next/link";
import { ArrowUpRight, Flame, ShieldCheck } from "lucide-react";
import type { Trend } from "@/lib/community/posts";

/**
 * Topluluk yan paneli — akışla aynı dil, iç içe kart yok.
 *
 * Gündem ve kurallar tek sütunda, ince ayraçlarla ayrılmış iki bölümdür;
 * her satırın tamamı bağlantıdır.
 */
export function CommunitySidebar({ trends }: { trends: Trend[] }) {
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-[calc(var(--header-h)+1.25rem)] flex flex-col gap-5">
        <section aria-label="Gündem">
          <header className="flex items-baseline justify-between gap-2 pb-2">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Flame className="size-4 text-primary" aria-hidden="true" />
              Gündem
            </h2>
            <span className="text-xs text-muted-foreground">son 3 gün</span>
          </header>

          {trends.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Henüz etiketli gönderi yok. Bir gönderide{" "}
              <span className="font-semibold text-primary">#etiket</span> kullan, burada listelensin.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-border/60 border-y border-border/60">
              {trends.map((trend) => (
                <li key={trend.tag}>
                  <Link
                    href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`}
                    className="press flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-primary"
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

        <section aria-label="Topluluk kuralları" className="rounded-surface bg-secondary/50 p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            Topluluk kuralları
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Spoiler verirken etiketle, tartışmayı kişiselleştirme.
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
          SerialAnime topluluğu · bir Ktan Labs kuruluşu
        </p>
      </div>
    </aside>
  );
}
