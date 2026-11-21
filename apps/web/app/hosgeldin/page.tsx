import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GenreOnboarding } from "@/components/onboarding/GenreOnboarding";
import { Page } from "@/components/ui/kit";
import { getSessionUser } from "@/lib/auth/viewer";
import { getGenrePreferences } from "@/lib/profile/preferences";

export const metadata: Metadata = { title: "Deneyimini özelleştir", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ duzenle?: string }>;
}

/**
 * Kayıt sonrası kısa onboarding: tür tercihleri öneri motorunu besler (talimat §11).
 * `?duzenle=1` ile daha önce tamamlamış kullanıcı seçimlerini değiştirebilir.
 */
export default async function WelcomePage({ searchParams }: PageProps) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  const { duzenle } = await searchParams;
  const editing = duzenle === "1";
  const preferences = await getGenrePreferences(user.id);
  if (preferences.completedAt !== null && !editing) redirect("/");

  return (
    <Page width="narrow" className="py-6 sm:py-10">
      <GenreOnboarding name={user.name} initialGenres={preferences.genres} editing={editing} />
    </Page>
  );
}
