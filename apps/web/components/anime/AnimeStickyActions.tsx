import Link from "next/link";
import { Bookmark, ListVideo, Play } from "lucide-react";

interface AnimeStickyActionsProps {
  slug: string;
  /** İzlenecek bölüm numarası (kaldığı yer ya da ilk bölüm). */
  episodeNumber: number;
  /** Bölüm yarıda kaldıysa düğme "Devam et" der. */
  isResume: boolean;
}

/**
 * Mobilde ekranın altına yapışan eylem çubuğu.
 *
 * Detay sayfası uzun: kullanıcı yorumlara ya da bölüm listesine indiğinde izleme
 * eylemine geri dönmek için başa kaydırmak zorunda kalmasın. Çubuk alt gezinmenin
 * ÜSTÜNDE durur (alt çubuğu kapatmaz) ve yalnızca mobilde görünür; masaüstünde
 * künyedeki eylemler zaten ekranda kalıyor.
 *
 * NOT: Konum `position: fixed` ile viewport'a göre hesaplanır. Bir üst öğede kalan
 * `transform`, fixed çocuklar için kapsayıcı blok yaratır ve çubuk sayfanın en altına
 * yapışır. Bu yüzden sayfa geçiş animasyonu yalnızca opacity kullanır
 * (`globals.css` → `.page-enter`).
 */
export function AnimeStickyActions({ slug, episodeNumber, isResume }: AnimeStickyActionsProps) {
  return (
    <div
      data-testid="anime-sticky-actions"
      // Alt çubuk yüksekliği + güvenli alan kadar yukarıda: iki çubuk üst üste binmez.
      style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px))" }}
      className="scroll-reveal-bar fixed inset-x-0 z-30 border-t border-border bg-background/95 px-3 py-2 shadow-[0_-1px_0_oklch(0_0_0/0.04)] backdrop-blur-md sm:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-2">
        <Link
          href="#bolumler"
          className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground"
        >
          <ListVideo className="size-4" aria-hidden="true" />
          Bölümler
        </Link>
        <Link
          href={`/anime/${slug}/bolum/${episodeNumber}`}
          className="press inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
          <span className="truncate">{isResume ? `${episodeNumber}. bölümden devam et` : `${episodeNumber}. bölümü izle`}</span>
        </Link>
        <Link
          href="#liste"
          aria-label="Puan ver, listene ekle"
          className="press grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground"
        >
          <Bookmark className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
