import Link from "next/link";
import { ArrowRight, CalendarClock, Compass, MessagesSquare, Search, Trophy } from "lucide-react";
import { ButtonLink, Page, PageHeader } from "@/components/ui/kit";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

const SHORTCUTS = [
  { href: "/anime", label: "Katalog", text: "Türe, sezona ve yıla göre süz", icon: Search },
  { href: "/takvim", label: "Yayın takvimi", text: "Bu haftanın bölümleri", icon: CalendarClock },
  { href: "/topluluk", label: "Topluluk", text: "Akışta konuşulanlar", icon: MessagesSquare },
  { href: "/gorevler", label: "Görevler", text: "Günlük hedefler ve XP", icon: Trophy },
] as const;

/**
 * 404 — adres bulunamadı.
 *
 * Sayfa bir çıkmaz değil, yönlendirme yüzeyi: sık kullanılan dört giriş noktası
 * ve başlık araması burada durur. Unbound'un sayfa kolonu ve başlık ritmi kullanılır.
 */
export default function NotFound() {
  return (
    <Page width="narrow" className="gap-6 py-10 sm:py-14">
      <PageHeader
        eyebrow="404 · Bulunamadı"
        title="Bu adres açılmıyor"
        description="Sayfa taşınmış, adı değişmiş ya da hiç var olmamış olabilir. Aşağıdan arayabilir veya en sık kullanılan bölümlerden devam edebilirsin."
      />

      <form method="get" action="/anime" role="search" className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="not-found-q" className="sr-only">
          Anime başlığında ara
        </label>
        <div className="relative min-w-0 flex-1">
          <Compass
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="not-found-q"
            type="search"
            name="q"
            maxLength={80}
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Anime adı yaz…"
            className="field h-11 w-full pl-9 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <button type="submit" className={cn(buttonVariants({ size: "default" }), "shrink-0")}>
          Ara
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </form>

      <section aria-labelledby="not-found-links" className="flex flex-col gap-2">
        <h2 id="not-found-links" className="screen-head">
          Bunun yerine
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="press group flex items-center gap-3 rounded-surface border bg-card p-3.5 shadow-surface transition-colors hover:border-line-strong hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-control border bg-secondary text-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.text}</span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <ButtonLink href="/" size="sm">
          Ana sayfaya dön
        </ButtonLink>
        <ButtonLink href="/hata-bildir" variant="ghost" size="sm">
          Bağlantı kırık mı? Bildir
        </ButtonLink>
      </div>
    </Page>
  );
}
