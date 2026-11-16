import type { Metadata } from "next";
import { Gift, Share2, UserPlus } from "lucide-react";
import { InviteCard } from "@/components/invites/InviteCard";
import { Page, PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Arkadaşını Davet Et", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: Share2, title: "Bağlantını paylaş", text: "Davet bağlantını mesajla, story'de ya da doğrudan gönder." },
  { icon: UserPlus, title: "Arkadaşın katılsın", text: "Bağlantıyla gelen arkadaşın hesabını oluşturduğunda davet sayılır." },
  { icon: Gift, title: "İkiniz de kazanın", text: "Ödüller anında işlenir; Sakura bakiyende birikir." },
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
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8">
          <InviteCard />

          <aside className="flex flex-col gap-2.5" aria-label="Nasıl çalışır">
            <h2 className="px-1 text-sm font-semibold">Nasıl çalışır</h2>
            <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3 p-3.5">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
                    aria-hidden="true"
                  >
                    <step.icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-1.5 text-[0.85rem] font-semibold">
                      <span className="text-[0.68rem] tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[0.78rem] leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="px-1 text-[0.7rem] leading-relaxed text-muted-foreground">
              Davet sayısında üst sınır yok; kötüye kullanım tespit edilirse ödüller geri alınabilir.
            </p>
          </aside>
        </div>
      )}
    </Page>
  );
}
