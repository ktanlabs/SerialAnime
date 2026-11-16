import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { ButtonLink, Page, PageHeader } from "@/components/ui/kit";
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
        description="Sohbetlerin gizli tutulur — yalnızca sen ve karşı taraf okuyabilir."
        actions={
          <ButtonLink href="/topluluk" variant="secondary" size="sm" icon={Users}>
            Topluluk
          </ButtonLink>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8">
        <div className="min-w-0">
          <MessagesInbox userId={user.id} />
        </div>

        <aside
          className="flex flex-col gap-3 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
          aria-label="Mesaj bilgileri"
        >
          <div className="flex items-start gap-2.5 rounded-xl bg-card px-4 py-3.5 ring-1 ring-foreground/10">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Mesajlar sunucuda şifrelenerek saklanır. Anahtar üretmen, cihaz eklemen ya da herhangi
              bir kurulum yapman gerekmez: her cihazdan doğrudan yazabilirsin.
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-muted/50 px-4 py-3.5">
            <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Birine yazmak için profilindeki{" "}
              <strong className="font-semibold text-foreground">Mesaj</strong> düğmesini kullan.
              Sohbet paylaşılabilir bir bağlantı olarak açılır.
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
