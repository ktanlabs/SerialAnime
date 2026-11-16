import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/viewer";
import { resolveConversationWithUsername } from "@/lib/community/messaging";

export const dynamic = "force-dynamic";

/**
 * Profildeki "Mesaj" düğmesinin hedefi: kullanıcı adını sunucuda konuşmaya çevirir ve
 * doğrudan `/mesajlar/<konuşma-id>` adresine yönlendirir. Böylece istemci yönlendirmelerinde
 * `@` içeren adreslere bağımlı kalmayız. Çözülemezse sebep, sohbet sayfasında gösterilir.
 */
export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ kullanici?: string }> }) {
  const { kullanici } = await searchParams;
  const username = kullanici?.trim().replace(/^@+/, "").toLowerCase();
  if (!username) redirect("/mesajlar");

  const user = await getSessionUser();
  if (!user) redirect("/giris");

  const resolved = await resolveConversationWithUsername(user.id, username);
  if (resolved.ok) redirect(`/mesajlar/${resolved.conversationId}`);

  redirect(`/mesajlar/@${encodeURIComponent(username)}`);
}
