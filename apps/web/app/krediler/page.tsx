import type { Metadata } from "next";
import Link from "next/link";
import {
  Captions,
  Code2,
  Database,
  Heart,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Page } from "@/components/ui/kit";

export const metadata: Metadata = {
  title: "Krediler",
  description: "SerialAnime'i mümkün kılan ekip, topluluk, veri kaynakları ve araçlar.",
};

interface CreditGroup {
  icon: typeof Heart;
  title: string;
  description: string;
  items: { name: string; note: string; href?: string }[];
}

const GROUPS: CreditGroup[] = [
  {
    icon: Users,
    title: "Ekip ve topluluk",
    description:
      "SerialAnime'i geliştiren, hata bildiren, kaynak öneren ve içerik ekleyen herkesin emeği var.",
    items: [
      { name: "SerialAnime geliştiricileri", note: "Tasarım, oynatıcı, altyapı ve topluluk özellikleri." },
      { name: "Moderatörler", note: "Topluluğun güvenli ve saygılı kalmasını sağlar." },
      { name: "Topluluk", note: "Hata raporları, geri bildirimler, incelemeler ve listeler." },
    ],
  },
  {
    icon: Database,
    title: "Veri kaynakları",
    description:
      "Anime künyeleri, bölüm bilgileri ve görseller açık veri kaynaklarından derlenir.",
    items: [
      { name: "AniList", note: "Anime künyeleri, türler, puanlar ve karakter bilgileri.", href: "https://anilist.co" },
      { name: "MyAnimeList", note: "Liste içe/dışa aktarma ve kullanıcı bağlantıları.", href: "https://myanimelist.net" },
      { name: "TMDB", note: "Arka plan görselleri ve fragman bilgileri.", href: "https://www.themoviedb.org" },
      { name: "Jikan", note: "Anime verileri için açık API erişimi.", href: "https://jikan.moe" },
    ],
  },
  {
    icon: Captions,
    title: "Altyazı ve yayın takvimi",
    description: "Bölümler altyazı ve yayın tarihleriyle birlikte okunur.",
    items: [
      { name: "OpenSubtitles", note: "Türkçe altyazı sağlayıcısı.", href: "https://www.opensubtitles.com" },
      { name: "Katalog sağlayıcıları", note: "Bölüm yayın tarihleri ve kaynak eşleşmeleri." },
    ],
  },
  {
    icon: Code2,
    title: "Açık kaynak araçlar",
    description: "SerialAnime bu araçlar üzerine kuruludur; hepsine teşekkürler.",
    items: [
      { name: "Next.js ve React", note: "Web uygulaması ve arayüz.", href: "https://nextjs.org" },
      { name: "hls.js", note: "Tarayıcıda HLS oynatma.", href: "https://github.com/video-dev/hls.js" },
      { name: "Tailwind CSS", note: "Arayüz stilleri.", href: "https://tailwindcss.com" },
      { name: "Drizzle ORM ve PostgreSQL", note: "Veritabanı katmanı.", href: "https://orm.drizzle.team" },
      { name: "Better Auth", note: "Kimlik doğrulama ve oturumlar.", href: "https://www.better-auth.com" },
      { name: "Lucide", note: "Arayüz simgeleri.", href: "https://lucide.dev" },
    ],
  },
  {
    icon: Server,
    title: "Altyapı",
    description: "Siteyi hızlı, erişilebilir ve güvenli tutan servisler.",
    items: [
      { name: "Vercel ve Cloudflare", note: "Barındırma, dağıtım ve medya aktarımı." },
      { name: "Neon", note: "Sunucusuz PostgreSQL veritabanı.", href: "https://neon.tech" },
      { name: "Resend", note: "Doğrulama ve bildirim e-postaları.", href: "https://resend.com" },
    ],
  },
];

export default function CreditsPage() {
  return (
    <Page width="default" className="gap-6 py-6 sm:py-10">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card p-6 shadow-surface sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_72%)]"
        />
        <div className="relative flex flex-col items-center text-center">
          <BrandMark className="size-16" />
          <p className="kicker mt-5">Krediler</p>
          <h1 className="mt-2 max-w-[22ch] font-secondary text-[1.8rem] font-bold leading-[1.08] tracking-[-0.035em] text-balance sm:text-4xl">
            SerialAnime&apos;i mümkün kılanlar
          </h1>
          <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-muted-foreground text-pretty">
            Anime günlüğünü, oynatıcıyı ve topluluğu ayakta tutan insanlara, açık veri kaynaklarına
            ve açık kaynak araçlara teşekkürler. Bu sayfa sitede kullanılan emeğin listesidir.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/hata-bildir"
              className="press inline-flex h-10 items-center gap-2 rounded-control border border-border bg-secondary px-4 text-[0.8125rem] font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              Katkı sağla
            </Link>
            <Link
              href="/topluluk"
              className="press inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Users className="size-4" aria-hidden="true" />
              Topluluğa katıl
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <section
              key={group.title}
              className="rounded-[1.5rem] border border-border bg-card p-5 shadow-surface sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="font-secondary text-lg font-bold tracking-[-0.02em]">{group.title}</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{group.description}</p>
              <ul className="mt-4 space-y-2.5">
                {group.items.map((item) => (
                  <li key={item.name} className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/70" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {item.href ? (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            className="underline decoration-border underline-offset-4 transition-colors hover:text-primary"
                          >
                            {item.name}
                          </a>
                        ) : (
                          item.name
                        )}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{item.note}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="flex flex-col gap-3 rounded-[1.5rem] border border-border bg-card p-5 shadow-surface sm:flex-row sm:items-start sm:gap-4 sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-secondary text-lg font-bold tracking-[-0.02em]">Telif hakkı ve içerik</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            SerialAnime içerikleri barındırmaz; bölümler üçüncü taraf kaynaklardan çözülür. Hak
            sahipleri kaldırma talepleri için{" "}
            <Link href="/dmca" className="font-semibold text-primary underline underline-offset-4">
              DMCA sayfasını
            </Link>{" "}
            kullanabilir. Bir içeriğin kaldırılmasını istersen süreç şeffaftır.
          </p>
        </div>
      </section>

      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-muted-foreground">
        <Heart className="size-3.5 text-primary" aria-hidden="true" />
        SerialAnime, anime sevenler tarafından anime sevenler için yapıldı.
      </p>
    </Page>
  );
}
