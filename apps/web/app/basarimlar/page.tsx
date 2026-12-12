import { redirect } from "next/navigation";

/** Rozet sistemi kaldırıldı: eski bağlantılar görevlere döner. */
export default function AchievementsPage() {
  redirect("/gorevler");
}
