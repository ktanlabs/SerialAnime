import { Clock3, ShieldCheck, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
}

const NOTES = [
  {
    icon: ShieldCheck,
    title: "Verilerin güvende",
    text: "Listelerin, puanların ve izleme geçmişin olduğu gibi korunuyor.",
  },
  {
    icon: Clock3,
    title: "Kısa bir ara",
    text: "Daha hızlı ve stabil bir deneyim için altyapıyı güncelliyoruz.",
  },
  {
    icon: Sparkles,
    title: "Hazır olduğunda haberin olur",
    text: "Bu sayfayı yenilediğinde site açılmışsa hazırız demektir.",
  },
];

/**
 * Bakım modunda gösterilen tek ekran. Navbar, alt çubuk, duyurular ve tüm etkileşimli arayüz
 * AppShell tarafından gizlenir; burada yalnızca marka, başlık, kısa mesaj ve durum notları kalır.
 */
export function MaintenanceScreen({ title = "Kısa bir ara verdik", message }: MaintenanceScreenProps) {
  return (
    <section
      aria-label="Bakım modu"
      className="relative mx-auto flex min-h-[calc(100dvh-var(--header-h)-2rem)] w-full max-w-2xl flex-col items-center justify-center overflow-hidden px-4 py-14 text-center"
    >
      {/* Yumuşak ışık: tema renkleriyle, abartısız. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{
          background:
            "radial-gradient(38rem 22rem at 50% -10%, color-mix(in oklab, var(--primary) 16%, transparent), transparent 70%), radial-gradient(30rem 18rem at 85% 110%, color-mix(in oklab, var(--sakura) 12%, transparent), transparent 72%)",
        }}
      />

      <BrandMark className="size-16 shadow-sm sm:size-20" />

      <p className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-muted-foreground backdrop-blur">
        <span className="size-1.5 animate-pulse rounded-full bg-primary" aria-hidden="true" />
        Bakım çalışması
      </p>

      <h1 className="mt-3 text-[1.9rem] font-semibold leading-[1.1] tracking-[-0.04em] text-balance sm:text-4xl">
        {title}
      </h1>

      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
        {message?.trim() || "Kısa bir bakım çalışması yapıyoruz. Çok yakında yeniden buradayız."}
      </p>

      <ul className="mt-9 grid w-full gap-2.5 text-left sm:grid-cols-3">
        {NOTES.map((note) => (
          <li
            key={note.title}
            className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/80 p-4 backdrop-blur"
          >
            <note.icon className="size-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold">{note.title}</span>
            <span className="text-xs leading-relaxed text-muted-foreground">{note.text}</span>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-[0.7rem] text-muted-foreground">
        SerialAnime · Anime günlüğü ve topluluk platformu
      </p>
    </section>
  );
}
