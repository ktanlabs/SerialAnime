import type { Metadata } from "next";
import Image from "next/image";
import { BookmarkCheck, CalendarDays, ListVideo, MessagesSquare } from "lucide-react";

export const metadata: Metadata = {
  // Kök şablon site adını ekler; burada tam başlık isteniyor.
  title: { absolute: "SerialAnime kapandı" },
  description: "SerialAnime iptal edildi. Proje durduruldu; sitenin hiçbir bölümü açılmıyor.",
  robots: { index: false, follow: false },
};

/** Geriye kalan tek şey hatırlananlar: projenin gerçekten sunduğu bölümler. */
const REMEMBERED = [
  { icon: BookmarkCheck, label: "İzleme günlüğü" },
  { icon: ListVideo, label: "Özel listeler" },
  { icon: MessagesSquare, label: "Topluluk" },
  { icon: CalendarDays, label: "Yayın takvimi" },
] as const;

/**
 * Kapanış sayfası: sitenin tamamı kapalıyken ziyaretçinin gördüğü tek ekran.
 *
 * Bilerek hiçbir düğme, form ya da bağlantı yok — çalışmayan hiçbir şey vaat etmiyor.
 * Sahne karanlık ve sinematik: izleyiciyi karşılayan son kare, bir jenerik sonu gibi.
 * Renkler tema tokenlarından bağımsız yazıldı; sayfa gece de gündüz de aynı görünür.
 */
export default function SiteClosedPage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#08080a] text-[#f2eee6]">
      {/* Atmosfer: sıcak bir tepe ışığı, soğuk bir köşe, ince ızgara ve üstte tek saç teli. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-[30rem] left-1/2 h-[56rem] w-[74rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,oklch(0.42_0.13_25/0.5),transparent)] blur-2xl" />
        <div className="absolute -bottom-[26rem] -left-[20rem] h-[46rem] w-[46rem] rounded-full bg-[radial-gradient(closest-side,oklch(0.32_0.09_300/0.42),transparent)] blur-2xl" />
        <div className="absolute inset-0 opacity-[0.05] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      </div>

      <header className="flex items-center justify-between gap-3 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8 sm:pt-7">
        <div className="flex items-center gap-2.5">
          <Image
            src="/brand/logo.png"
            alt=""
            width={26}
            height={26}
            priority
            className="rounded-md opacity-80"
          />
          <span
            style={{ fontFamily: "var(--font-bebas)" }}
            className="text-[1.05rem] leading-none tracking-[0.2em] text-[#f2eee6]/70"
          >
            SERIALANIME
          </span>
        </div>
        <p className="rounded-full border border-[#f2eee6]/12 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[#f2eee6]/40">
          Arşiv kapalı
        </p>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8 sm:py-16">
        <div className="w-full max-w-[38rem]">
          <p className="rise-in flex items-center gap-3 text-[0.62rem] font-bold uppercase tracking-[0.3em] text-[#e4765c]">
            <span aria-hidden="true" className="h-px w-8 shrink-0 bg-[#e4765c]/60" />
            Proje iptal edildi
          </p>

          <h1
            style={{ fontFamily: "var(--font-bebas)" }}
            className="rise-in mt-5 text-[clamp(3.4rem,13vw,6.4rem)] font-normal uppercase leading-[0.85] tracking-[0.01em] text-[#fbf8f2] [animation-delay:80ms]"
          >
            Perde
            <br />
            <span className="text-[#fbf8f2]/40">kapandı.</span>
          </h1>

          <p className="rise-in mt-7 max-w-[46ch] text-[1.02rem] leading-[1.75] text-[#e7e1d6] [animation-delay:160ms] sm:text-[1.08rem]">
            <strong className="font-semibold text-[#fbf8f2]">SerialAnime iptal edildi.</strong>{" "}
            Proje burada duruyor: site artık geliştirilmiyor, yeni bölüm gelmiyor ve hiçbir sayfası
            açılmıyor.
          </p>

          <p className="rise-in mt-4 max-w-[46ch] text-[0.94rem] leading-[1.8] text-[#a8a29a] [animation-delay:220ms]">
            Liste yapan, puan veren, tartışan, gece yarısı bir bölüm daha ekleyen herkese teşekkürler.
            Bu sayfa, geriye kalan tek sayfa.
          </p>

          <div
            aria-hidden="true"
            className="rise-in mt-9 flex items-center gap-3 [animation-delay:280ms]"
          >
            <span className="h-px flex-1 bg-gradient-to-r from-[#f2eee6]/20 to-transparent" />
            <span
              style={{ fontFamily: "var(--font-bebas)" }}
              className="text-[0.7rem] tracking-[0.4em] text-[#f2eee6]/35"
            >
              SON
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-[#f2eee6]/20 to-transparent" />
          </div>

          <ul className="rise-in mt-8 flex flex-wrap gap-2 [animation-delay:340ms]">
            {REMEMBERED.map((item) => (
              <li
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#f2eee6]/12 bg-[#f2eee6]/[0.03] px-2.5 py-1.5 text-[0.72rem] font-medium text-[#f2eee6]/55"
              >
                <item.icon className="size-3.5 shrink-0" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <footer className="flex flex-col gap-1.5 border-t border-[#f2eee6]/10 px-5 py-5 text-[0.7rem] text-[#f2eee6]/35 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>SerialAnime — anime günlüğü ve topluluğu</p>
        <p className="tabular-nums">Kapalı · 2026</p>
      </footer>
    </main>
  );
}
