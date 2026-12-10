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
  invalid: "Kullanıcı adı geçersiz. Adresteki adı kontrol et ya da profilden tekrar dene.",
  not_found: "Böyle bir kullanıcı yok. Kullanıcı adını kontrol et.",
  blocked: "Bu kullanıcıyla mesajlaşamazsın (engel ya da gizlilik ayarı).",
  banned: "Bu kullanıcı yasaklandığı için mesajlaşamazsın.",
  age_restricted:
    "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  self: "Kendine mesaj gönderemezsin. Bir arkadaşının profilinden mesaj atabilirsin.",
} as const;

/** Yüzde kodlaması bozuk gelse bile adresi çözebilelim; hata fırlatırsa ham değerle devam edilir. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Kişiye doğrudan yaz: `/mesajlar/@kullanıcı` adresi konuşmayı açar (yoksa başlatır).
 * `/mesajlar/<konuşma-id>` de aynı sohbeti açar; `@` düşmüş olsa da çıplak kullanıcı adı çözülür.
 */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  const { id: rawId } = await params;
  const id = safeDecode(rawId).trim();

  if (UUID_RE.test(id)) {
    return (
      <div className="page-frame flex flex-col py-4 sm:py-6">
        <ConversationThread conversationId={id} userId={user.id} />
      </div>
    );
  }

  const username = id.replace(/^@+/, "");
  if (!/^[a-z0-9_]+$/i.test(username)) notFound();

  const resolved = await resolveConversationWithUsername(user.id, username);
  if (!resolved.ok) {
    return (
      <div className="page-frame flex flex-col gap-5 py-6 sm:py-10">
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
    <div className="page-frame flex flex-col gap-4 py-4 sm:py-6">
      <ConversationThread conversationId={resolved.conversationId} userId={user.id} />
    </div>
  );
}
