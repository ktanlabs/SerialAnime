import type { Metadata } from "next";
import { Gift, Share2, UserPlus } from "lucide-react";
import { InviteCard } from "@/components/invites/InviteCard";
import { Page, PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Arkadaşını Davet Et", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STEPS = [
  {
    icon: Share2,
    title: "Bağlantını paylaş",
    text: "Kopyala ya da telefonun paylaş menüsüyle gönder. Tek bağlantı yeterli.",
  },
  {
    icon: UserPlus,
    title: "Arkadaşın katılsın",
    text: "Bağlantıyla gelen arkadaşın hesabını oluşturduğunda davet sayılır.",
  },
  {
    icon: Gift,
    title: "İkiniz de kazanın",
    text: "XP ve Sakura anında işlenir; bakiye hesabında birikir.",
  },
] as const;

export default async function InvitePage() {
  const user = await getSessionUser();

  return (
    <Page className="gap-4 py-4 sm:gap-6 sm:py-6">
      <PageHeader
        eyebrow="Topluluk"
        title="Arkadaşını davet et"
        description="Davet bağlantını paylaş; arkadaşın katıldığında ikiniz de kazanın."
      />

      {!user ? (
        <SignedOutCard
          icon={UserPlus}
          title="Davet bağlantını almak için giriş yap"
          description="Davetler hesabına bağlıdır; arkadaşın katıldığında ödüller ikinize de işlenir."
          bullets={[
            "Kişisel davet bağlantın hesabına bağlı olarak üretilir.",
            "Arkadaşın bağlantıyla kaydolduğunda ödül anında işlenir.",
            "Kazandığın Sakura hesabında birikir.",
          ]}
          next="/davet"
        />
      ) : (
        <div className="flex flex-col gap-4">
          <InviteCard />

          <section aria-labelledby="nasil-calisir" className="flex flex-col gap-2">
            <h2 id="nasil-calisir" className="px-0.5 text-sm font-semibold">
              Nasıl çalışır
            </h2>
            <ol className="divide-y divide-border overflow-hidden rounded-surface border bg-card shadow-surface">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3 p-4">
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-control bg-primary/10 text-primary"
                    aria-hidden="true"
                  >
                    <step.icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <p className="text-sm font-semibold">{step.title}</p>
                      <span className="text-[0.68rem] font-semibold tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[0.82rem] leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <p className="px-0.5 text-[0.72rem] leading-relaxed text-muted-foreground">
            Davet sayısında üst sınır yok. Kötüye kullanım tespit edilirse ödüller geri alınabilir.
          </p>
        </div>
      )}
    </Page>
  );
}
