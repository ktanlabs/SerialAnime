import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { UserRoundX } from "lucide-react";
import { ConversationThread } from "@/components/messages/ConversationThread";
import { ButtonLink, EmptyState } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import { resolveConversationWithUsername } from "@/lib/community/messaging";

export const metadata: Metadata = { title: "Sohbet", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REASON_TEXT = {
  not_found: "Böyle bir kullanıcı yok. Kullanıcı adını kontrol et.",
  blocked: "Bu kullanıcıyla mesajlaşamazsın (engel ya da gizlilik ayarı).",
  age_restricted: "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  self: "Kendine mesaj gönderemezsin. Bir arkadaşının profilinden mesaj atabilirsin.",
} as const;

/** Kişiye doğrudan yaz: `/mesajlar/@kullanıcı` adresi konuşmayı açar (yoksa başlatır). */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  const { id } = await params;

  if (id.startsWith("@")) {
    const resolved = await resolveConversationWithUsername(user.id, decodeURIComponent(id));
    if (!resolved.ok) {
      if (resolved.error === "invalid") notFound();
      return (
        <div className="flex flex-col gap-5 py-5">
          <EmptyState
            icon={UserRoundX}
            title="Sohbet açılamadı"
            description={REASON_TEXT[resolved.error]}
            action={
              <ButtonLink href="/mesajlar" variant="secondary" size="sm">
                Mesajlara dön
              </ButtonLink>
            }
          />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4 py-4">
        <ConversationThread conversationId={resolved.conversationId} userId={user.id} />
      </div>
    );
  }

  if (!UUID_RE.test(id)) notFound();
  return (
    <div className="flex flex-col gap-4 py-4">
      <ConversationThread conversationId={id} userId={user.id} />
    </div>
  );
}
