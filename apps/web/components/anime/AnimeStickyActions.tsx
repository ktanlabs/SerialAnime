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
 * eylemine geri dönmek için başa kaydırmak zorunda kalmasın. Cam kapsül alt
 * gezinmenin ÜSTÜNDE durur ve yalnızca mobilde görünür.
 *
 * NOT: Konum `position: fixed` ile viewport'a göre hesaplanır. Bir üst öğede kalan
 * `transform`, fixed çocuklar için kapsayıcı blok yaratır; bu yüzden bu çubuk
 * animasyonlu bir kapsayıcının içine alınmaz.
 */
export function AnimeStickyActions({ slug, episodeNumber, isResume }: AnimeStickyActionsProps) {
  return (
    <div
      data-testid="anime-sticky-actions"
      // Alt çubuk yüksekliği + güvenli alan kadar yukarıda: iki çubuk üst üste binmez.
      style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px))" }}
      className="scroll-reveal-bar fixed inset-x-0 z-30 px-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] sm:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-1 rounded-surface border border-border bg-background/90 p-1 shadow-surface backdrop-blur-xl">
        <Link
          href="#bolumler"
          className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-surface px-3 text-[0.8125rem] font-semibold text-muted-foreground"
        >
          <ListVideo className="size-4" aria-hidden="true" />
          Bölümler
        </Link>
        <Link
          href={`/anime/${slug}/bolum/${episodeNumber}`}
          className="press inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-surface bg-primary px-4 text-[0.8125rem] font-bold text-primary-foreground"
        >
          <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
          <span className="truncate">{isResume ? `${episodeNumber}. bölümden devam et` : `${episodeNumber}. bölümü izle`}</span>
        </Link>
        <Link
          href="#liste"
          aria-label="Listene ekle"
          className="press grid size-11 shrink-0 place-items-center rounded-surface text-muted-foreground"
        >
          <Bookmark className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
