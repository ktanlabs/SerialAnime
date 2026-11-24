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
      className="scroll-reveal-bar fixed inset-x-0 z-30 px-3 pb-2 sm:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center gap-2 rounded-full border border-foreground/10 bg-[color-mix(in_oklab,var(--background)_86%,transparent)] p-1.5 shadow-[0_18px_44px_-18px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <Link
          href="#bolumler"
          className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-foreground/10 px-3.5 text-sm font-bold text-foreground"
        >
          <ListVideo className="size-4" aria-hidden="true" />
          Bölümler
        </Link>
        <Link
          href={`/anime/${slug}/bolum/${episodeNumber}`}
          className="press inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-sm font-extrabold text-background"
        >
          <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
          <span className="truncate">{isResume ? `${episodeNumber}. bölümden devam et` : `${episodeNumber}. bölümü izle`}</span>
        </Link>
        <Link
          href="#liste"
          aria-label="Puan ver, listene ekle"
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-foreground/10 text-foreground"
        >
          <Bookmark className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
