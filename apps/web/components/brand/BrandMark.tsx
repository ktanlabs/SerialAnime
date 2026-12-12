import { cn } from "@/lib/core/cn";

/**
 * SerialAnime markası — sitenin TEK logo kaynağı `public/brand/logo.png`.
 * Üst çubuk, yan menü, giriş/kayıt ekranları, paylaşım kartları ve uygulama
 * simgesi aynı dosyayı gösterir.
 */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- statik marka dosyası; boyutu sınıf belirler
    <img
      src="/brand/logo.png"
      alt={title ?? (title === "" ? "" : "SerialAnime")}
      draggable={false}
      decoding="async"
      className={cn("shrink-0 rounded-[26%] object-contain", className)}
    />
  );
}

/** Amblem + kelime markası. Üst çubuk ve giriş ekranları aynı kilidi kullanır. */
export function BrandLockup({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark className={compact ? "size-9" : "size-10"} />
      <span
        className={cn(
          "min-w-0 flex-col leading-none",
          compact ? "hidden min-[480px]:flex" : "flex",
        )}
      >
        <span className="text-[1.15rem] font-extrabold tracking-[-0.03em] text-foreground">
          Serial<span className="text-sakura">Anime</span>
        </span>
        {!compact ? (
          <span className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            bir Ktan Labs ürünü
          </span>
        ) : null}
      </span>
    </span>
  );
}
