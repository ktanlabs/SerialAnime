import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Şifreni sıfırla",
  // Sıfırlama belirteci URL'de taşınır: referrer'a sızmasın, dizine girmesin.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

interface PageProps {
  searchParams: Promise<{ token?: string; error?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: PageProps) {
  const { token, error } = await searchParams;
  return <ResetPasswordForm token={token ?? null} linkInvalid={error !== undefined} />;
}
