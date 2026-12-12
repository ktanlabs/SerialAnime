import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Mesajlar kabuğu.
 *
 * Masaüstünde iki panel: solda sabit sohbet listesi, sağda açık sohbet. Liste
 * sohbet değişince yeniden yüklenmez. Mobilde tek panel kalır; liste yalnızca
 * gelen kutusu sayfasında görünür.
 */
export default async function MessagesLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <div className="page-frame grid w-full gap-4 py-4 sm:py-6 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
      <aside className="hidden min-w-0 lg:block lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:overflow-hidden lg:rounded-surface lg:border lg:bg-card lg:shadow-surface">
        <MessagesInbox userId={user.id} panel />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
