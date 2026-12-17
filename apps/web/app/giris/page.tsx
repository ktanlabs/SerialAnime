import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { isGoogleEnabled } from "@/lib/auth/providers";

export const metadata: Metadata = {
  title: "Giriş yap",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ dogrulandi?: string; google?: string; silme?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const { dogrulandi, google, silme } = await searchParams;
  return (
    <LoginForm
      justVerified={dogrulandi === "1"}
      googleError={google === "hata"}
      googleEnabled={isGoogleEnabled()}
      deletionNotice={silme === "1"}
    />
  );
}
