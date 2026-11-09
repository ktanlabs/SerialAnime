import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { CompleteAccountForm } from "@/components/auth/CompleteAccountForm";
import { auth } from "@/lib/auth/auth";

export const metadata: Metadata = { title: "Hesabını tamamla", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Google ile ilk giriş sonrası: kullanıcı adı + doğum tarihi (yaş kapısı). Tamamlanana kadar hesap platformda kimliksiz sayılır. */
export default async function CompleteAccountPage() {
  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!session) redirect("/giris");
  const user = session.user as typeof session.user & { onboardingCompleted?: boolean };
  if (user.onboardingCompleted !== false) redirect("/");
  return <CompleteAccountForm email={user.email} />;
}
