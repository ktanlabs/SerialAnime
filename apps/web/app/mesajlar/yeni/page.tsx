import { redirect } from "next/navigation";

/**
 * Eski "yeni sohbet" akışı kaldırıldı: sohbetler artık `/mesajlar/@kullanıcı`
 * adresinde doğrudan açılıyor (profilden "Mesaj" düğmesi).
 */
export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ kullanici?: string }> }) {
  const { kullanici } = await searchParams;
  const username = kullanici?.trim().replace(/^@+/, "");
  redirect(username ? `/mesajlar/@${encodeURIComponent(username)}` : "/mesajlar");
}
