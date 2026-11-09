import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpFlow } from "@/components/auth/SignUpFlow";
import { isGoogleEnabled } from "@/lib/auth/providers";

export const metadata: Metadata = {
  title: "Kayıt ol",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  // `SignUpFlow` davet bağlantısını okumak için `useSearchParams` kullanıyor; Next.js bu kancayı
  // yalnızca bir Suspense sınırı içinde derler (aksi halde build hatası verir).
  return (
    <Suspense fallback={null}>
      <SignUpFlow googleEnabled={isGoogleEnabled()} />
    </Suspense>
  );
}
