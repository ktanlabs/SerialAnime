import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "SerialAnime kapandı" },
  description: "SerialAnime kapatıldı. Site yayında değil; bu sayfa dışındaki hiçbir adres açılmıyor.",
  robots: { index: false, follow: false },
};

/**
 * Kapanış kartı.
 *
 * Yön: projenin kendi vurgu rengi (sıcak kırmızı) tam alan, üstünde tek renk baskı gibi
 * dizilmiş dev grotesk. Gradyan, ışıma, cam panel, rozet, ikon, çip yok — süsleme yerine
 * hiyerarşi ve boşluk. Sahne, bir dağıtımcının son kartı: perde kalkar, üç satır düşer.
 *
 * Hareket tek koreografi: kâğıt perde yukarı çekilir, sonra başlık satırları maskeden
 * yükselir, künye çizgileri soldan çizilir. `prefers-reduced-motion` hepsini kapatır.
 */
export default function SiteClosedPage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#9e2d19] text-[#f6ece0]">
      {/* Açılış perdesi: yalnızca ilk yüklemede, fare/klavye etkileşimini engellemeden. */}
      <div
        aria-hidden="true"
        className="closed-lift pointer-events-none absolute inset-0 z-20 bg-[#f5e9d8]"
      />

      <div className="mx-auto flex w-full max-w-[92rem] flex-1 flex-col px-5 sm:px-8 lg:px-12">
        <header className="relative flex items-baseline justify-between gap-4 pb-3.5 pt-4 text-[0.6rem] uppercase leading-none tracking-[0.26em] text-[#f0d9c8] sm:text-[0.65rem]">
          <span className="font-semibold text-[#f9f3e8]">SerialAnime</span>
          <span className="tabular-nums">Duyuru · 28.11.2026</span>
          <span
            aria-hidden="true"
            className="closed-draw absolute inset-x-0 bottom-0 h-px bg-[#f6ece0]/25"
          />
        </header>

        <div className="grid flex-1 content-center gap-10 py-14 sm:gap-12 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-end lg:gap-16 lg:py-16">
          <h1 className="text-[clamp(3.4rem,14vw,10.5rem)] font-extrabold uppercase leading-[0.8] tracking-[-0.045em] text-[#f9f3e8]">
            {["Proje", "iptal", "edildi."].map((line, index) => (
              <span key={line} className="block overflow-hidden pb-[0.04em]">
                <span
                  className="closed-wipe block"
                  style={{ animationDelay: `${640 + index * 90}ms` }}
                >
                  {line}
                </span>
              </span>
            ))}
          </h1>

          <div
            className="closed-rise max-w-[36ch] border-t border-[#f6ece0]/30 pt-5 lg:border-l lg:border-t-0 lg:pb-1 lg:pl-8 lg:pt-0"
            style={{ animationDelay: "1040ms" }}
          >
            <p className="text-[1rem] leading-[1.65] text-[#f9f3e8]">
              SerialAnime kapatıldı. Site artık yayında değil: bu sayfa dışındaki hiçbir adres
              açılmıyor, yeni içerik yayınlanmıyor.
            </p>
            <p className="mt-4 text-[0.9rem] leading-[1.7] text-[#efdcca]">
              İzleme günlüğü, özel listeler, yayın takvimi ve topluluk akışı bu projeyle birlikte
              sona erdi. Buraya kadar eşlik eden herkese teşekkürler.
            </p>
          </div>
        </div>

        <footer className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-4 pt-3.5 text-[0.6rem] uppercase tracking-[0.24em] text-[#f0d9c8] sm:text-[0.65rem]">
          <span
            aria-hidden="true"
            className="closed-draw absolute inset-x-0 top-0 h-px bg-[#f6ece0]/25"
            style={{ animationDelay: "1180ms" }}
          />
          <span>Durum · Kapalı</span>
          <span>Tüm sayfalar devre dışı</span>
          <span className="tabular-nums">2026</span>
        </footer>
      </div>
    </main>
  );
}
