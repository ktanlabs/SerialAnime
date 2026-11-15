import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { ButtonLink, Page, PageHeader, Panel } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Mesajlar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Hesap"
        title="Mesajlar"
        description="Sohbetlerin uçtan uca şifreli — sunucu içeriği okuyamaz."
        actions={
          <ButtonLink href="/topluluk" variant="secondary" size="sm" icon={Users}>
            Topluluk
          </ButtonLink>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
        <Panel padded={false} className="min-w-0 overflow-hidden">
          <MessagesInbox userId={user.id} />
        </Panel>

        <aside className="flex flex-col gap-4" aria-label="Mesaj bilgileri">
          <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface-2/50 px-4 py-3.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Anahtarlar bu tarayıcıda üretilir ve cihazında kalır. Yeni bir cihazda ilk açılışta anahtar
              hazırlanır; karşı taraf sana ancak bundan sonra şifreli yazabilir.
            </p>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Birine yazmak için profilindeki <strong className="font-semibold text-fg">Mesaj</strong> düğmesini
            kullan. Sohbet, adres çubuğunda paylaşılabilir bir bağlantı olarak açılır.
          </p>
        </aside>
      </div>
    </Page>
  );
}
