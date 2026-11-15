import type { Metadata } from "next";
import { Gift, Share2, UserPlus } from "lucide-react";
import { InviteCard } from "@/components/invites/InviteCard";
import { PageHeader, Panel } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Arkadaşını Davet Et", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: Share2, title: "Bağlantını paylaş", text: "Davet bağlantını arkadaşınla paylaş — mesaj, story ya da doğrudan." },
  { icon: UserPlus, title: "Arkadaşın katılsın", text: "Bağlantıyla gelen arkadaşın hesabını oluşturduğunda bağlantı sayılır." },
  { icon: Gift, title: "İkiniz de kazanın", text: "Ödüller anında hesabına işlenir; Sakura bakiyende birikir." },
] as const;

export default async function InvitePage() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Topluluk"
        title="Arkadaşını davet et"
        description="Davet bağlantını paylaş; arkadaşın katıldığında ikiniz de kredi kazanın."
      />
      {!user ? (
        <SignedOutCard
          icon={UserPlus}
          title="Davet bağlantını almak için giriş yap"
          description="Davetler hesabına bağlıdır; arkadaşın katıldığında krediler ikinize de işlenir."
          bullets={[
            "Kişisel davet bağlantın hesabına bağlı olarak üretilir.",
            "Arkadaşın bağlantıyla kaydolduğunda kredi anında işlenir.",
            "Kazandığın Sakura hesabında birikir; etkinlik ödüllerinde kullanılır.",
          ]}
          next="/davet"
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <InviteCard />

          <aside className="flex flex-col gap-2.5" aria-label="Nasıl çalışır">
            <p className="eyebrow px-1">Nasıl çalışır</p>
            <Panel padded={false} className="divide-y divide-border">
              {STEPS.map((step, index) => (
                <div key={step.title} className="flex items-start gap-3 p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-primary" aria-hidden="true">
                    <step.icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {index + 1}. {step.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </div>
              ))}
            </Panel>
          </aside>
        </div>
      )}
    </div>
  );
}
