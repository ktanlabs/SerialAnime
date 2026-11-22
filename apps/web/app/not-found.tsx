import Link from "next/link";
import { ArrowRight, CalendarClock, Compass, MessagesSquare, Search, Trophy } from "lucide-react";
import { ButtonLink } from "@/components/ui/kit";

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
 * ve başlık araması burada durur. Kutu yerine yüzey farkı kullanılır; yalnızca
 * "nereye gideyim" sorusuna cevap veren öğeler öne çıkar.
 */
export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 py-10 sm:py-14">
      <header className="flex flex-col gap-2">
        <p className="eyebrow flex items-center gap-2">
          <Compass className="size-3.5" aria-hidden="true" />
          404 · Bulunamadı
        </p>
        <h1 className="text-[2rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-[2.6rem]">
          Bu adres açılmıyor
        </h1>
        <p className="max-w-lg text-[0.92rem] leading-relaxed text-muted-foreground text-pretty">
          Sayfa taşınmış, adı değişmiş ya da hiç var olmamış olabilir. Aşağıdan arayabilir veya en sık
          kullanılan bölümlerden devam edebilirsin.
        </p>
      </header>

      <form
        method="get"
        action="/anime"
        role="search"
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="not-found-q" className="sr-only">
          Anime başlığında ara
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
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
            className="h-11 w-full rounded-lg bg-muted pl-9 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <button
          type="submit"
          className="press inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Ara
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </form>

      <section aria-labelledby="not-found-links" className="flex flex-col gap-2">
        <h2 id="not-found-links" className="px-0.5 text-sm font-semibold">
          Bunun yerine
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl bg-muted/40 p-3.5 ring-1 ring-foreground/8 transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-background text-primary">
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

      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
        <ButtonLink href="/" size="sm">
          Ana sayfaya dön
        </ButtonLink>
        <ButtonLink href="/hata-bildir" variant="ghost" size="sm">
          Bağlantı kırık mı? Bildir
        </ButtonLink>
      </div>
    </div>
  );
}
