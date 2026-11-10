import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpFlow } from "@/components/auth/SignUpFlow";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { loadAuthArtwork } from "@/lib/auth/artwork";

export const metadata: Metadata = {
  title: "Kayıt ol",
  robots: { index: false, follow: false },
};

export default async function SignUpPage() {
  // `SignUpFlow` davet bağlantısını okumak için `useSearchParams` kullanıyor; Next.js bu kancayı
  // yalnızca bir Suspense sınırı içinde derler (aksi halde build hatası verir).
  const artwork = await loadAuthArtwork();
  return (
    <Suspense fallback={null}>
      <SignUpFlow googleEnabled={isGoogleEnabled()} artwork={artwork} />
    </Suspense>
  );
}
