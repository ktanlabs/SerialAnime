import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { createMobileHandoffToken } from "@/lib/auth/mobile-handoff";
import { HandoffRedirect } from "@/components/auth/HandoffRedirect";

export default async function MobileHandoffPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.session?.token) {
    redirect("/giris?google=hata");
  }
  const code = createMobileHandoffToken(session.session.token);
  const deepLink = `com.serialanime.app://auth/handoff?code=${encodeURIComponent(code)}`;
  return <HandoffRedirect deepLink={deepLink} code={code} />;
}