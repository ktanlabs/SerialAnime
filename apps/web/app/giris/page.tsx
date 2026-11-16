import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { loadAuthArtwork } from "@/lib/auth/artwork";

export const metadata: Metadata = {
  title: "Giriş yap",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ dogrulandi?: string; google?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const { dogrulandi, google } = await searchParams;
  const artwork = await loadAuthArtwork();
  return (
    <LoginForm
      justVerified={dogrulandi === "1"}
      googleError={google === "hata"}
      googleEnabled={isGoogleEnabled()}
      artwork={artwork}
    />
  );
}
