import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { MessagesInbox } from "@/components/messages/MessagesInbox";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Mesajlar kabuğu.
 *
 * Mobilde sohbet tam ekran: üst başlık ile alt sekme çubuğu arasındaki yüksekliğin
 * tamamı sohbete ait, sayfa kaymaz. Masaüstünde iki panel: solda sabit liste, sağda
 * sohbet. Liste sohbet değişince yeniden yüklenmez.
 */
export default async function MessagesLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-0 px-0 py-0 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-4 lg:px-4 lg:py-6">
      <aside className="hidden min-w-0 lg:sticky lg:top-[calc(var(--header-h)+0.5rem)] lg:block lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:overflow-hidden lg:rounded-surface lg:border lg:bg-card lg:shadow-surface">
        <MessagesInbox userId={user.id} panel />
      </aside>
      {/* Mobilde tam ekran sohbet: yükseklik, üst başlık ile alt sekme çubuğu arasındaki alandır. */}
      <div
        className="h-[calc(var(--app-height,100dvh)-var(--header-h)-var(--tabbar-h)-env(safe-area-inset-bottom,0px))] min-w-0 overflow-hidden lg:h-[calc(100dvh-var(--header-h)-3rem)]"
        style={{ height: "calc(var(--app-height, 100dvh) - var(--header-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px))" }}
      >
        {children}
      </div>
    </div>
  );
}
