"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/core/cn";

/**
 * SerialAnime markası — "SW" monogramı (geçici yedek).
 *
 * Beyaz harfler mürekkep bir zeminde durur; pembe saç tutamları harflerin arkasından
 * geçip yanlara dökülür, iki küçük el harflerin kenarından tutar. Amblem tek renge
 * indirgenebilecek kadar kalın, 24 px'te bile okunacak kadar sade çizilmiştir.
 */
export function SwMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id="sw-hair" x1="0.15" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#FFC2DA" />
          <stop offset="0.45" stopColor="#F078A9" />
          <stop offset="1" stopColor="#B93A72" />
        </linearGradient>
        <linearGradient id="sw-ink" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#1D1722" />
          <stop offset="1" stopColor="#120F16" />
        </linearGradient>
        <linearGradient id="sw-skin" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#FFDCC4" />
          <stop offset="1" stopColor="#E9AE8C" />
        </linearGradient>
      </defs>

      <rect width="120" height="120" rx="30" fill="url(#sw-ink)" />
      <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="29.25" fill="none" stroke="#FFFFFF" strokeOpacity="0.09" />

      {/* Harflerin arkasındaki saç kütlesi ve yan tutamlar */}
      <g fill="url(#sw-hair)">
        <path d="M45 30c1-12 12-21 26-21 13 0 24 7 29 18-8-5-15-6-23-3-5 2-11 3-17 2-6-1-11 0-15 4z" />
        <path d="M31 22c-6 10-8 24-7 38 1 10-2 18-8 24 8-2 14-7 17-14 4-9 3-19 5-28 1-7 3-14 6-19-5-3-9-3-13-1z" opacity="0.92" />
        <path d="M97 28c7 8 10 19 10 31 0 12 3 22 9 29-9-3-15-10-18-19-3-10-1-20-3-29-1-6-3-11-6-16 3-1 6 1 8 4z" opacity="0.9" />
        <path d="M55 12c8-5 18-5 26 0-9 0-18 3-26 0z" opacity="0.55" />
      </g>

      {/* Saç üzerindeki ince çizgiler */}
      <g fill="none" stroke="#9C2A5C" strokeWidth="1.6" strokeLinecap="round" opacity="0.45">
        <path d="M58 15c9 2 18 1 26-3" />
        <path d="M53 22c10 3 21 2 30-2" />
        <path d="M33 28c-2 12-2 23-4 34" />
        <path d="M101 36c1 10 2 20 5 29" />
      </g>

      {/* S ve W — kalın, yuvarlak uçlu tek vuruş harfler */}
      <g fill="none" stroke="#FFFCFA" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
        <path d="M46 40c-3-5-11-6-15-2-4 5-2 10 3 13l6 3c6 3 7 10 3 14-5 5-13 3-17-2" />
        <path d="M53 36l7 42 9-26 9 26 7-42" />
      </g>

      {/* Harflerin dibindeki gölge: beyazı zeminden ayırır */}
      <g fill="none" stroke="#000000" strokeOpacity="0.16" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2)">
        <path d="M46 40c-3-5-11-6-15-2-4 5-2 10 3 13l6 3c6 3 7 10 3 14-5 5-13 3-17-2" />
        <path d="M53 36l7 42 9-26 9 26 7-42" />
      </g>

      {/* Eller: solda S'in belini, sağda W'nin dış bacağını kavrar */}
      <g fill="url(#sw-skin)" stroke="#B77A5E" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M15 55c4-3 9-3 13 0l3 3-2 10-4 3-7-1c-3-2-4-5-4-8z" />
        <path d="M18 51c2-3 6-3 8-1l4 5-4 3-5-4z" />
        <path d="M24 51c2-2 6-1 7 1l2 4-4 2-4-3z" />
        <path d="M30 54c2-2 5 0 5 2l1 4-4 1-3-4z" />
        <path d="M105 55c-4-3-9-3-13 0l-3 3 2 10 4 3 7-1c3-2 4-5 4-8z" />
        <path d="M102 51c-2-3-6-3-8-1l-4 5 4 3 5-4z" />
        <path d="M96 51c-2-2-6-1-7 1l-2 4 4 2 4-3z" />
        <path d="M90 54c-2-2-5 0-5 2l-1 4 4 1 3-4z" />
      </g>

      {/* Tırnak izleri */}
      <g fill="none" stroke="#C9886B" strokeWidth="1" strokeLinecap="round" opacity="0.7">
        <path d="M21 57l1 6" />
        <path d="M26 57l1 6" />
        <path d="M99 57l-1 6" />
        <path d="M94 57l-1 6" />
      </g>
    </svg>
  );
}

/**
 * Uygulamadaki marka görseli. `public/brand/logo.png` yüklendiğinde onu kullanır;
 * dosya yoksa ya da okunamazsa yerleşik SVG monogramına düşer.
 */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  // Yerleşik monogram her zaman temeldir; yüklenen logo onun üzerine biner.
  // Böylece dosya yoksa/bozuksa kırık görsel simgesi görünmez (hidrasyondan önce
  // hata verse bile): monogram yerinde kalır.
  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    if (image.complete) setLoaded(image.naturalWidth > 0);
  }, []);

  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)}>
      {loaded ? null : <SwMark className="size-full" title={title} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- statik marka dosyası, boyut sınıfla sabit */}
      <img
        ref={imageRef}
        src="/brand/logo.png"
        alt={title ?? ""}
        aria-hidden={title ? undefined : true}
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(false)}
        className={cn(
          "absolute inset-0 size-full rounded-[26%] object-contain transition-opacity duration-150",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </span>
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
      <span className={cn("min-w-0 flex-col leading-none", compact ? "hidden min-[380px]:flex" : "flex")}>
        <span className="font-display text-[1.15rem] font-extrabold tracking-[-0.03em] text-fg">
          Serial<span className="text-sakura">Anime</span>
        </span>
        {!compact ? (
          <span className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.22em] text-muted-foreground">
            Anime günlüğü
          </span>
        ) : null}
      </span>
    </span>
  );
}
