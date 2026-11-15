import Link from "next/link";
import { ArrowUpRight, Hash, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import type { Trend } from "@/lib/community/posts";

/** Geniş ekranda zaman tünelinin sağında duran panel: gündem etiketleri ve topluluk bağlantıları. */
export function CommunitySidebar({ trends }: { trends: Trend[] }) {
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-[calc(var(--header-h)+1.25rem)] flex flex-col gap-3.5">
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <header className="flex items-center gap-2 border-b border-line px-4 py-3">
            <TrendingUp className="size-4 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-bold">Gündem</h2>
            <span className="ml-auto text-xs text-muted-foreground">son 3 gün</span>
          </header>
          {trends.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              Henüz etiketli gönderi yok. Bir gönderide <span className="font-semibold text-accent">#etiket</span> kullan, burada
              listelensin.
            </p>
          ) : (
            <ul>
              {trends.map((trend, index) => (
                <li key={trend.tag} className="border-b border-line/60 last:border-0">
                  <Link
                    href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60"
                  >
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">#{trend.tag}</span>
                      <span className="block text-xs text-muted-foreground">{trend.count} gönderi</span>
                    </span>
                    <Hash className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-bold">Topluluk kuralları</h2>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Spoiler verirken etiketle, tartışmayı kişiselleştirme. Kuralların tamamı kısa bir sayfada.
          </p>
          <Link
            href="/topluluk-kurallari"
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
          >
            Kuralları oku
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>

        <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <Sparkles className="size-3.5" aria-hidden="true" />
          SerialAnime topluluğu · herkese açık akış
        </p>
      </div>
    </aside>
  );
}
